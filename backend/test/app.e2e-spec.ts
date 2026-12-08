import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

describe('Generator API (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('generates the requested number of records', async () => {
    const response = await request(app.getHttpServer())
      .post('/generate')
      .send({
        count: 3,
        preset: 'users',
        locale: 'en',
      })
      .expect(200);

    expect(response.body).toHaveLength(3);
  });

  it('rejects a count below the minimum', async () => {
    const response = await request(app.getHttpServer())
      .post('/generate')
      .send({
        count: 0,
        preset: 'users',
        locale: 'en',
      })
      .expect(400);

    const body: unknown = response.body;

    expect(body).toHaveProperty('statusCode', 400);

    expect(body).toHaveProperty(
      'message',
      expect.arrayContaining(['count must not be less than 1']),
    );
  });

  it('streams records and ends with a done event', async () => {
    const response = await request(app.getHttpServer())
      .post('/generate/custom/stream')
      .send({
        count: 3,
        locale: 'en',
        fields: [
          {
            name: 'score',
            type: 'number',
            min: 7,
            max: 7,
          },
        ],
      })
      .buffer(true)
      .parse((res, callback) => {
        let text = '';

        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          text += chunk;
        });
        res.on('end', () => callback(null, text));
        res.on('error', (error: Error) => callback(error, null));
      })
      .expect(200)
      .expect('Content-Type', /application\/x-ndjson/);

    const raw: unknown = response.body;

    if (typeof raw !== 'string') {
      throw new Error('Expected an NDJSON response.');
    }

    const events = raw
      .trim()
      .split('\n')
      .map(
        (line) =>
          JSON.parse(line) as {
            type: string;
            records?: { score: number }[];
            completed?: number;
            total?: number;
          },
      );

    expect(events.length).toBeGreaterThanOrEqual(2);

    let completed = 0;

    for (const event of events.slice(0, -1)) {
      expect(event.type).toBe('batch');
      expect(event.total).toBe(3);

      const records = event.records ?? [];

      expect(records.length).toBeGreaterThan(0);

      for (const record of records) {
        expect(record).toEqual({ score: 7 });
      }

      completed += records.length;

      expect(event.completed).toBe(completed);
    }

    expect(completed).toBe(3);

    expect(events[events.length - 1]).toEqual({
      type: 'done',
      completed: 3,
      total: 3,
    });
  });

  it.each(['2024-01', '2024-02-30', '20240-01-01', '2024-01-02T12:00:00Z'])(
    'rejects invalid date format or value: %s',
    async (date) => {
      await request(app.getHttpServer())
        .post('/generate/custom/stream')
        .send({
          count: 1,
          fields: [
            {
              name: 'createdAt',
              type: 'date',
              startDate: date,
              endDate: '2024-12-31',
            },
          ],
        })
        .expect(400);
    },
  );

  afterEach(async () => {
    await app.close();
  });
});
