import { expect, it, vi } from "vitest";
import { readNdjson } from "./readNdjson";

const encoder = new TextEncoder();

function createStream(...chunks: string[]) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
      }

      controller.close();
    },
  });
}

it("parses events split across chunks", async () => {
  const stream = createStream(
    '{"type":"batch","records":',
    '[{"id":1}],"completed":1,"total":1}\n',
    '{"type":"done","completed":1,"total":1}',
  );

  const onEvent = vi.fn();

  await readNdjson(stream, onEvent);

  expect(onEvent).toHaveBeenCalledTimes(2);

  expect(onEvent).toHaveBeenNthCalledWith(1, {
    type: "batch",
    records: [{ id: 1 }],
    completed: 1,
    total: 1,
  });

  expect(onEvent).toHaveBeenNthCalledWith(2, {
    type: "done",
    completed: 1,
    total: 1,
  });

  expect(stream.locked).toBe(false);
});

it("decodes multibyte characters split across chunks", async () => {
  const bytes = encoder.encode('{"type":"error","message":"日本語"}\n');

  const cut = bytes.indexOf(0xe6) + 1;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes.slice(0, cut));
      controller.enqueue(bytes.slice(cut));
      controller.close();
    },
  });

  const onEvent = vi.fn();

  await readNdjson(stream, onEvent);

  expect(onEvent).toHaveBeenCalledWith({
    type: "error",
    message: "日本語",
  });
});

it("cancels the stream when JSON parsing fails", async () => {
  const cancel = vi.fn();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode("invalid-json\n"));
    },
    cancel,
  });

  await expect(readNdjson(stream, vi.fn())).rejects.toThrow(SyntaxError);

  expect(cancel).toHaveBeenCalledTimes(1);
  expect(stream.locked).toBe(false);
});

it("cancels the stream when the event handler throws", async () => {
  const cancel = vi.fn();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        encoder.encode('{"type":"done","completed":1,"total":1}\n'),
      );
    },
    cancel,
  });

  await expect(
    readNdjson(stream, () => {
      throw new Error("Handler failed");
    }),
  ).rejects.toThrow("Handler failed");

  expect(cancel).toHaveBeenCalledTimes(1);
  expect(stream.locked).toBe(false);
});
