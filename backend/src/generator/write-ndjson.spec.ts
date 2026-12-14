import { EventEmitter } from 'node:events';
import type { Response } from 'express';
import { Logger, PayloadTooLargeException } from '@nestjs/common';
import { writeNdjson } from './write-ndjson';

jest.mock('./generatorLimits', () => ({
  MAX_STREAM_BYTES: 1024,
}));

function createMockResponse() {
  const res = Object.assign(new EventEmitter(), {
    destroyed: false,
    setHeader: jest.fn(),
    setTimeout: jest.fn(),
    destroy: jest.fn(),
    write: jest.fn<boolean, [string]>().mockReturnValue(true),
    end: jest.fn<void, [string]>(),
  });

  return {
    res,
    response: res as unknown as Response,
  };
}

function* createBatches(
  ...batches: unknown[][]
): Generator<readonly unknown[]> {
  yield* batches;
}

afterEach(() => {
  jest.restoreAllMocks();
});

it('rejects an oversized estimated response before sending headers', async () => {
  const { res, response } = createMockResponse();

  const batches = createBatches([{ value: 'x'.repeat(1500) }]);

  await expect(writeNdjson(response, batches, 1)).rejects.toThrow(
    PayloadTooLargeException,
  );

  expect(res.setHeader).not.toHaveBeenCalled();
  expect(res.write).not.toHaveBeenCalled();
  expect(res.end).not.toHaveBeenCalled();
});

it('ends the stream when the actual response exceeds the limit', async () => {
  const { res, response } = createMockResponse();

  const batches = createBatches(
    [{ value: 'small' }],
    [{ value: 'x'.repeat(1500) }],
  );

  await writeNdjson(response, batches, 2);

  expect(res.write).toHaveBeenCalledTimes(1);

  expect(res.end).toHaveBeenCalledWith(
    JSON.stringify({
      type: 'error',
      message: 'Response size limit exceeded.',
    }) + '\n',
  );
});

it('waits for drain before writing the next batch', async () => {
  const { res, response } = createMockResponse();

  res.write.mockReturnValueOnce(false);

  const batches = createBatches([{ score: 1 }], [{ score: 2 }]);

  const pending = writeNdjson(response, batches, 2);

  await new Promise<void>((resolve) => setImmediate(resolve));

  const writesBeforeDrain = res.write.mock.calls.length;

  res.emit('drain');

  await pending;

  expect(writesBeforeDrain).toBe(1);
  expect(res.write).toHaveBeenCalledTimes(2);

  expect(res.end).toHaveBeenCalledWith(
    JSON.stringify({
      type: 'done',
      completed: 2,
      total: 2,
    }) + '\n',
  );
});

it('stops generation when the client disconnects', async () => {
  const { res, response } = createMockResponse();

  res.write.mockReturnValueOnce(false);

  const batches = createBatches([{ score: 1 }], [{ score: 2 }]);

  const nextSpy = jest.spyOn(batches, 'next');

  const pending = writeNdjson(response, batches, 2);

  res.destroyed = true;
  res.emit('close');

  await pending;

  expect(nextSpy).toHaveBeenCalledTimes(1);
  expect(res.write).toHaveBeenCalledTimes(1);
  expect(res.end).not.toHaveBeenCalled();

  expect(res.listenerCount('drain')).toBe(0);
  expect(res.listenerCount('close')).toBe(0);
});

it('logs runtime errors and sends an error event', async () => {
  const { res, response } = createMockResponse();

  const loggerSpy = jest
    .spyOn(Logger.prototype, 'error')
    .mockImplementation(() => undefined);

  function* brokenBatches(): Generator<readonly unknown[]> {
    yield [{ score: 1 }];

    throw new Error('Unexpected generation failure');
  }

  await writeNdjson(response, brokenBatches(), 2);

  expect(res.write).toHaveBeenCalledTimes(1);
  expect(loggerSpy).toHaveBeenCalledTimes(1);

  expect(res.end).toHaveBeenCalledWith(
    JSON.stringify({
      type: 'error',
      message: 'Stream interrupted.',
    }) + '\n',
  );
});
