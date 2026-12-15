import { Test, TestingModule } from '@nestjs/testing';
import { GeneratorService } from './generator.service';
import { GeneratePreset } from './dto/generate-data.dto';

jest.mock('@faker-js/faker/locale/en', () => {
  const fakerMock = {
    string: {
      alphanumeric: () => 'SAMPLE',
      uuid: () => 'mock-uuid',
    },
    number: {
      int: () => 1,
    },
    person: {
      fullName: () => 'Test User',
      firstName: () => 'Test',
      lastName: () => 'User',
    },
    internet: {
      email: () => 'test@example.com',
      exampleEmail: () => 'test.user@example.com',
    },
    phone: {
      number: () => '0123456789',
    },
  };

  return {
    faker: fakerMock,
  };
});

jest.mock('@faker-js/faker/locale/vi', () =>
  jest.requireMock<typeof import('@faker-js/faker/locale/en')>(
    '@faker-js/faker/locale/en',
  ),
);

jest.mock('@faker-js/faker/locale/ja', () =>
  jest.requireMock<typeof import('@faker-js/faker/locale/en')>(
    '@faker-js/faker/locale/en',
  ),
);

describe('GeneratorService', () => {
  let service: GeneratorService;

  const invalidFieldCases = [
    {
      label: 'duplicate field names',
      fields: [
        { name: 'score', type: 'number' as const },
        { name: 'score', type: 'number' as const },
      ],
      message: 'Field names must be unique.',
    },
    {
      label: 'invalid number range',
      fields: [{ name: 'score', type: 'number' as const, min: 100, max: 1 }],
      message: 'Invalid number range.',
    },
    {
      label: 'invalid choice options',
      fields: [{ name: 'status', type: 'choice' as const, options: [] }],
      message: 'Invalid choice options.',
    },
    {
      label: 'invalid date range',
      fields: [
        {
          name: 'date',
          type: 'date' as const,
          startDate: '2024-12-31',
          endDate: '2024-01-01',
        },
      ],
      message: 'Invalid date range.',
    },
    {
      label: 'empty pattern',
      fields: [{ name: 'code', type: 'pattern' as const, pattern: '' }],
      message: 'Invalid pattern.',
    },
  ];

  it('rejects excessive generation workload', () => {
    const fields = Array.from({ length: 50 }, (_, index) => ({
      name: `field${index}`,
      type: 'number' as const,
      min: 1,
      max: 100,
    }));

    expect(() => service.generateCustom(4001, fields)).toThrow(
      'Generation request is too large.',
    );
  });

  it('allows generation at the workload limit', () => {
    const fields = Array.from({ length: 50 }, (_, index) => ({
      name: `field${index}`,
      type: 'number' as const,
      min: 1,
      max: 100,
    }));

    const records = service.generateCustom(400, fields);

    expect(records).toHaveLength(400);
    expect(Object.keys(records[0])).toHaveLength(50);
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [GeneratorService],
    }).compile();

    service = module.get<GeneratorService>(GeneratorService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('preserves special field names in generated records', () => {
    const records = service.generateCustom(1, [
      { name: '__proto__', type: 'string' },
      { name: 'constructor', type: 'number', min: 1, max: 1 },
    ]);

    expect(records).toHaveLength(1);
    expect(Object.keys(records[0])).toEqual(['__proto__', 'constructor']);

    expect(typeof records[0]['__proto__']).toBe('string');
    expect(records[0]['constructor']).toBe(1);

    const json = JSON.stringify(records);

    expect(json).toContain('"__proto__":');
    expect(json).toContain('"constructor":1');
  });
  it('should split 125 records into batches of 50, 50, 25', () => {
    const service = new GeneratorService();

    const batches = [
      ...service.generateCustomBatches(125, [
        { name: 'score', type: 'number' },
      ]),
    ];

    expect(batches.map((batch) => batch.length)).toEqual([50, 50, 25]);
  });

  it('should reject oversized batch generation', () => {
    const fields = Array.from({ length: 50 }, (_, i) => ({
      name: `field${i}`,
      type: 'number' as const,
    }));

    expect(() => [...service.generateCustomBatches(20_001, fields)]).toThrow(
      'Generation request is too large.',
    );
  });

  it('should split Quick Generate into batches of 50, 50, 25', () => {
    const batches = [
      ...service.generateQuickBatches(125, GeneratePreset.USERS, 'en'),
    ];

    expect(batches.map((batch) => batch.length)).toEqual([50, 50, 25]);
    expect(batches.flat()).toHaveLength(125);
  });

  it.each(invalidFieldCases)(
    'rejects $label in custom generation',
    ({ fields, message }) => {
      expect(() => service.generateCustom(1, fields)).toThrow(message);
    },
  );

  it.each(invalidFieldCases)(
    'rejects $label in custom streaming',
    ({ fields, message }) => {
      expect(() => [...service.generateCustomBatches(1, fields)]).toThrow(
        message,
      );
    },
  );
});
