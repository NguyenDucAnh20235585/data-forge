import { Injectable, BadRequestException } from '@nestjs/common';
import { getFaker, generatePersonName, type DataLocale } from './faker-locale';
import { GeneratePreset } from './dto/generate-data.dto';
import { generatePreset } from './preset-generator';
import { generatePattern } from './pattern-generator';
import { ensureResponseSize } from './response-size';
import { generateEplSeason } from './epl-generator';
import { PRODUCT_CATALOG } from './product-catalog';

import {
  MAX_QUICK_RECORDS,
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

type CustomField = {
  name: string;
  type:
    | 'personName'
    | 'productName'
    | 'companyName'
    | 'number'
    | 'email'
    | 'string'
    | 'choice'
    | 'phoneNumber'
    | 'date'
    | 'pattern'
    | 'firstName'
    | 'lastName'
    | 'city'
    | 'country'
    | 'url'
    | 'ipv4'
    | 'uuid'
    | 'boolean';
  min?: number;
  max?: number;
  length?: number;
  options?: string[];
  startDate?: string;
  endDate?: string;
  pattern?: string;
};

type GenerationLimits = {
  maxRecords: number;
  maxCells: number;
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
    if (!Number.isInteger(count) || count < 1 || count > MAX_QUICK_RECORDS) {
      throw new BadRequestException('Invalid record count.');
    }
    if (preset === GeneratePreset.EPL_TABLE) {
      if (count !== 20) {
        throw new BadRequestException('EPL table requires exactly 20 records.');
      }

      yield generatePreset(20, preset, locale);
      return;
    }
    for (let start = 0; start < count; start += batchSize) {
      const size = Math.min(batchSize, count - start);

      yield generatePreset(size, preset, locale);
    }
  }

  generateCustom(
    count: number,
    fields: CustomField[],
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
    fields: CustomField[],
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
    fields: CustomField[],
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
    fields: CustomField[],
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
    fields: CustomField[],
    faker: ReturnType<typeof getFaker>,
    locale: DataLocale,
  ): Record<string, string | number | boolean> {
    const record = Object.create(null) as Record<
      string,
      string | number | boolean
    >;

    for (const field of fields) {
      if (field.type === 'personName') {
        record[field.name] = generatePersonName(locale).fullName;
      } else if (field.type === 'firstName') {
        record[field.name] = faker.person.firstName();
      } else if (field.type === 'lastName') {
        record[field.name] = faker.person.lastName();
      } else if (field.type === 'city') {
        record[field.name] = faker.location.city();
      } else if (field.type === 'country') {
        record[field.name] = faker.location.country();
      } else if (field.type === 'url') {
        record[field.name] = faker.internet.url();
      } else if (field.type === 'ipv4') {
        record[field.name] = faker.internet.ipv4();
      } else if (field.type === 'uuid') {
        record[field.name] = faker.string.uuid();
      } else if (field.type === 'boolean') {
        record[field.name] = faker.datatype.boolean();
      } else if (field.type === 'productName') {
        record[field.name] =
          faker.helpers.arrayElement(PRODUCT_CATALOG).name[locale];
      } else if (field.type === 'companyName') {
        record[field.name] = faker.company.name();
      } else if (field.type === 'number') {
        record[field.name] = faker.number.int({
          min: field.min ?? 1,
          max: field.max ?? 100,
        });
      } else if (field.type === 'email') {
        record[field.name] = faker.internet.exampleEmail();
      } else if (field.type === 'string') {
        record[field.name] = faker.string.alphanumeric({
          length: field.length ?? 8,
        });
      } else if (field.type === 'choice') {
        if (!field.options) {
          throw new BadRequestException('Invalid choice options.');
        }
        record[field.name] = faker.helpers.arrayElement(field.options);
      } else if (field.type === 'phoneNumber') {
        record[field.name] = faker.phone.number();
      } else if (field.type === 'date') {
        if (!field.startDate || !field.endDate) {
          throw new BadRequestException('Invalid date range.');
        }

        record[field.name] = faker.date
          .between({
            from: field.startDate,

            to: new Date(Date.parse(field.endDate) + 86_399_999),
          })
          .toISOString()
          .slice(0, 10);
      } else if (field.type === 'pattern') {
        if (!field.pattern) {
          throw new BadRequestException('Invalid pattern.');
        }
        record[field.name] = generatePattern(field.pattern);
      }
    }

    return record;
  }
}
