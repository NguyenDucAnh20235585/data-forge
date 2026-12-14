import { Transform, Type } from 'class-transformer';
import type { DataLocale } from '../faker-locale';
import {
  IsArray,
  ArrayMinSize,
  IsIn,
  IsInt,
  IsString,
  Max,
  Min,
  ValidateNested,
  Matches,
  IsOptional,
  IsDateString,
  ArrayMaxSize,
  MaxLength,
} from 'class-validator';

import { MAX_CUSTOM_RECORDS, MAX_CUSTOM_FIELDS } from '../generatorLimits';
import { CUSTOM_FIELD_TYPES, type CustomFieldType } from '../field-types';

export class CustomFieldDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @MaxLength(64)
  @Matches(/\S/, {
    message: 'Field name cannot be empty.',
  })
  name!: string;

  @IsOptional()
  @IsInt()
  min?: number;

  @IsOptional()
  @IsInt()
  max?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  length?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  options?: string[];

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  startDate?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  endDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Matches(/\S/, {
    message: 'Pattern cannot be empty.',
  })
  pattern?: string;

  @IsIn([...CUSTOM_FIELD_TYPES])
  type!: CustomFieldType;
}

export class GenerateCustomDto {
  @IsInt()
  @Min(1)
  @Max(MAX_CUSTOM_RECORDS)
  count!: number;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_CUSTOM_FIELDS)
  @ValidateNested({ each: true })
  @Type(() => CustomFieldDto)
  fields!: CustomFieldDto[];

  @IsOptional()
  @IsIn(['en', 'vi', 'ja'])
  locale?: DataLocale;
}
