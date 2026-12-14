import { afterEach, expect, it, vi } from "vitest";
import { generateDataStream } from "./generatorApi";

afterEach(() => {
  vi.unstubAllGlobals();
});

const batch = {
  type: "batch",
  records: [{ id: 1 }],
  completed: 1,
  total: 1,
};

const done = {
  type: "done",
  completed: 1,
  total: 1,
};

function mockStream(...events: object[]) {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        new Response(events.map((event) => JSON.stringify(event)).join("\n")),
      ),
  );
}

it("returns records and reports valid streaming progress", async () => {
  mockStream(batch, done);

  const onProgress = vi.fn();

  const records = await generateDataStream(
    "quick",
    { count: 1, preset: "users" },
    "en",
    onProgress,
  );

  expect(records).toEqual([{ id: 1 }]);
  expect(onProgress).toHaveBeenCalledTimes(1);
  expect(onProgress).toHaveBeenCalledWith(1, 1, [{ id: 1 }]);
});

it.each([
  {
    name: "invalid progress",
    events: [{ ...batch, completed: 2 }, done],
    message: "Invalid streaming progress.",
  },
  {
    name: "premature completion",
    events: [done],
    message: "Incomplete streaming response.",
  },
  {
    name: "missing done event",
    events: [batch],
    message: "Stream ended without completion.",
  },
  {
    name: "event after completion",
    events: [batch, done, batch],
    message: "Unexpected event after completion.",
  },
  {
    name: "server error event",
    events: [{ type: "error", message: "Stream interrupted." }],
    message: "Stream interrupted.",
  },
])("rejects $name", async ({ events, message }) => {
  mockStream(...events);

  await expect(
    generateDataStream("quick", { count: 1, preset: "users" }, "en", vi.fn()),
  ).rejects.toThrow(message);
});

it("preserves rate limit error details", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ message: "Too Many Requests" }), {
        status: 429,
        headers: { "Retry-After": "60" },
      }),
    ),
  );

  await expect(
    generateDataStream("quick", { count: 1, preset: "users" }, "en", vi.fn()),
  ).rejects.toMatchObject({
    name: "ApiError",
    status: 429,
    message: "Too Many Requests",
    retryAfter: "60",
  });
});
