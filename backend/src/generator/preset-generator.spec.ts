import { GeneratorService } from './generator.service';
import { GeneratePreset } from './dto/generate-data.dto';
import { generatePreset } from './preset-generator';
import { getFaker } from './faker-locale';

it('generates valid HTTP status codes for each API route', () => {
  getFaker('en').seed(51);

  const allowedStatuses: Record<string, number[]> = {
    'GET /api/users': [200, 401, 403, 429, 500],
    'GET /api/products': [200, 429, 500],
    'GET /api/orders': [200, 401, 403, 429, 500],
    'GET /api/health': [200, 503],
    'POST /api/orders': [201, 400, 401, 403, 409, 429, 500],
    'POST /api/auth/login': [200, 400, 401, 429, 500],
    'PATCH /api/users/me': [200, 400, 401, 403, 409, 429, 500],
  };

  const records = generatePreset(500, GeneratePreset.API_LOGS);
  const routesWithErrors = new Set<string>();

  for (const record of records) {
    if (!('statusCode' in record) || typeof record.statusCode !== 'number') {
      throw new Error('Invalid API log record.');
    }

    const route = `${record.method} ${record.endpoint}`;

    expect(allowedStatuses[route]).toContain(record.statusCode);

    if (record.statusCode >= 400) {
      routesWithErrors.add(route);
    }
  }

  expect(routesWithErrors).toEqual(new Set(Object.keys(allowedStatuses)));
});

it.each([
  { preset: GeneratePreset.ORDERS, field: 'createdAt', days: 90 },
  { preset: GeneratePreset.API_LOGS, field: 'timestamp', days: 7 },
])(
  'generates $preset in chronological order across batches',
  ({ preset, field, days }) => {
    const service = new GeneratorService();
    const start = Date.now();

    const batches = [...service.generateQuickBatches(125, preset)];

    expect(batches.map((batch) => batch.length)).toEqual([50, 50, 25]);

    const timestamps = batches
      .flat()
      .map((record) =>
        Date.parse(String((record as Record<string, unknown>)[field])),
      );

    expect(timestamps).toHaveLength(125);

    for (const timestamp of timestamps) {
      expect(timestamp).toBeGreaterThanOrEqual(
        start - days * 24 * 60 * 60 * 1000,
      );
      expect(timestamp).toBeLessThanOrEqual(Date.now());
    }

    for (let i = 1; i < timestamps.length; i++) {
      expect(timestamps[i]).toBeGreaterThan(timestamps[i - 1]);
    }
  },
);
