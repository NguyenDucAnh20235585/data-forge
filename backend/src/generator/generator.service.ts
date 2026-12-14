import { Injectable, BadRequestException } from '@nestjs/common';
import { getFaker, generatePersonName, type DataLocale } from './faker-locale';
import { GeneratePreset } from './dto/generate-data.dto';
import { generatePreset } from './preset-generator';
import { generatePattern } from './pattern-generator';
import { ensureResponseSize } from './response-size';
import { generateEplSeason } from './epl-generator';
import { PRODUCT_CATALOG } from './product-catalog';
import type { CustomFieldType } from './field-types';
import type { CustomFieldDto } from './dto/generate-custom.dto';

import {
  MAX_QUICK_RECORDS,
  MAX_QUICK_STREAM_RECORDS,
  MAX_CUSTOM_RECORDS,
  MAX_CUSTOM_FIELDS,
  MAX_CUSTOM_CELLS,
  MAX_CUSTOM_JSON_RECORDS,
  MAX_CUSTOM_JSON_CELLS,
} from './generatorLimits';

import {
  validateFieldNames,
  validateNumberRanges,
  validateChoiceOptions,
  validateDateRanges,
  validatePatterns,
} from './custom-validator';

type GenerationLimits = {
  maxRecords: number;
  maxCells: number;
};

type FieldGenerator = (
  field: CustomFieldDto,
  faker: ReturnType<typeof getFaker>,
  locale: DataLocale,
) => string | number | boolean;

const FIELD_GENERATORS: Record<CustomFieldType, FieldGenerator> = {
  firstName: (_field, faker) => faker.person.firstName(),
  lastName: (_field, faker) => faker.person.lastName(),
  city: (_field, faker) => faker.location.city(),
  country: (_field, faker) => faker.location.country(),
  url: (_field, faker) => faker.internet.url(),
  ipv4: (_field, faker) => faker.internet.ipv4(),
  uuid: (_field, faker) => faker.string.uuid(),
  boolean: (_field, faker) => faker.datatype.boolean(),
  companyName: (_field, faker) => faker.company.name(),
  email: (_field, faker) => faker.internet.exampleEmail(),
  phoneNumber: (_field, faker) => faker.phone.number(),

  personName: (_field, _faker, locale) => generatePersonName(locale).fullName,

  productName: (_field, faker, locale) =>
    faker.helpers.arrayElement(PRODUCT_CATALOG).name[locale],

  number: (field, faker) =>
    faker.number.int({
      min: field.min ?? 1,
      max: field.max ?? 100,
    }),

  string: (field, faker) =>
    faker.string.alphanumeric({
      length: field.length ?? 8,
    }),

  choice: (field, faker) => {
    if (!field.options) {
      throw new BadRequestException('Invalid choice options.');
    }

    return faker.helpers.arrayElement(field.options);
  },

  date: (field, faker) => {
    if (!field.startDate || !field.endDate) {
      throw new BadRequestException('Invalid date range.');
    }

    return faker.date
      .between({
        from: field.startDate,
        to: new Date(Date.parse(field.endDate) + 86_399_999),
      })
      .toISOString()
      .slice(0, 10);
  },

  pattern: (field) => {
    if (!field.pattern) {
      throw new BadRequestException('Invalid pattern.');
    }

    return generatePattern(field.pattern);
  },
};

@Injectable()
export class GeneratorService {
  generate(
    count: number,
    preset: GeneratePreset = GeneratePreset.USERS,
    locale: DataLocale = 'en',
  ) {
    if (!Number.isInteger(count) || count < 1 || count > MAX_QUICK_RECORDS) {
      throw new BadRequestException('Invalid record count.');
    }
    if (preset === GeneratePreset.EPL_TABLE && count !== 20) {
      throw new BadRequestException('EPL table requires exactly 20 records.');
    }

    const records = generatePreset(count, preset, locale);

    ensureResponseSize(records);

    return records;
  }

  *generateQuickBatches(
    count: number,
    preset: GeneratePreset = GeneratePreset.USERS,
    locale: DataLocale = 'en',
    batchSize = 50,
  ) {
    if (
      !Number.isInteger(count) ||
      count < 1 ||
      count > MAX_QUICK_STREAM_RECORDS
    ) {
      throw new BadRequestException('Invalid record count.');
    }
    if (preset === GeneratePreset.EPL_TABLE) {
      if (count !== 20) {
        throw new BadRequestException('EPL table requires exactly 20 records.');
      }

      yield generatePreset(20, preset, locale);
      return;
    }
    const now = Date.now();

    for (let start = 0; start < count; start += batchSize) {
      const size = Math.min(batchSize, count - start);

      yield generatePreset(size, preset, locale, {
        total: count,
        offset: start,
        now,
      });
    }
  }

  generateCustom(
    count: number,
    fields: CustomFieldDto[],
    locale: DataLocale = 'en',
  ) {
    const faker = this.prepareCustomGeneration(count, fields, locale, {
      maxRecords: MAX_CUSTOM_JSON_RECORDS,
      maxCells: MAX_CUSTOM_JSON_CELLS,
    });

    const records: Record<string, string | number | boolean>[] = [];

    for (const batch of this.createCustomBatches(
      count,
      fields,
      faker,
      locale,
    )) {
      records.push(...batch);
    }
    ensureResponseSize(records);

    return records;
  }

  getEplSeason(locale: DataLocale = 'en') {
    return generateEplSeason(locale);
  }

  private prepareCustomGeneration(
    count: number,
    fields: CustomFieldDto[],
    locale: DataLocale,
    limits: GenerationLimits,
  ): ReturnType<typeof getFaker> {
    if (
      !Number.isInteger(count) ||
      count < 1 ||
      count > limits.maxRecords ||
      fields.length > MAX_CUSTOM_FIELDS ||
      count * fields.length > limits.maxCells
    ) {
      throw new BadRequestException('Generation request is too large.');
    }

    const faker = getFaker(locale);

    validateFieldNames(fields);
    validateNumberRanges(fields);
    validateChoiceOptions(fields);
    validateDateRanges(fields);
    validatePatterns(fields);

    return faker;
  }

  *generateCustomBatches(
    count: number,
    fields: CustomFieldDto[],
    locale: DataLocale = 'en',
  ): Generator<Record<string, string | number | boolean>[]> {
    const faker = this.prepareCustomGeneration(count, fields, locale, {
      maxRecords: MAX_CUSTOM_RECORDS,
      maxCells: MAX_CUSTOM_CELLS,
    });

    yield* this.createCustomBatches(count, fields, faker, locale);
  }

  private *createCustomBatches(
    count: number,
    fields: CustomFieldDto[],
    faker: ReturnType<typeof getFaker>,
    locale: DataLocale,
    batchSize = 50,
  ): Generator<Record<string, string | number | boolean>[]> {
    for (let start = 0; start < count; start += batchSize) {
      const batch: Record<string, string | number | boolean>[] = [];

      const size = Math.min(batchSize, count - start);

      for (let i = 0; i < size; i++) {
        batch.push(this.createCustomRecord(fields, faker, locale));
      }

      yield batch;
    }
  }

  private createCustomRecord(
    fields: CustomFieldDto[],
    faker: ReturnType<typeof getFaker>,
    locale: DataLocale,
  ): Record<string, string | number | boolean> {
    const record = Object.create(null) as Record<
      string,
      string | number | boolean
    >;

    for (const field of fields) {
      record[field.name] = FIELD_GENERATORS[field.type](field, faker, locale);
    }

    return record;
  }
}
