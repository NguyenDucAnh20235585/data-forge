import { IsEnum, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import type { DataLocale } from '../faker-locale';
import {
  MAX_QUICK_RECORDS,
  MAX_QUICK_STREAM_RECORDS,
} from '../generatorLimits';

export enum GeneratePreset {
  USERS = 'users',
  PRODUCTS = 'products',
  EMPLOYEES = 'employees',
  EPL_TABLE = 'eplTable',
  UMAMUSUME = 'umamusume',
  ORDERS = 'orders',
  API_LOGS = 'apiLogs',
}

export class GenerateDataOptionsDto {
  @IsOptional()
  @IsEnum(GeneratePreset)
  preset?: GeneratePreset;

  @IsOptional()
  @IsIn(['en', 'vi', 'ja'])
  locale?: DataLocale;
}

export class GenerateDataDto extends GenerateDataOptionsDto {
  @IsInt()
  @Min(1)
  @Max(MAX_QUICK_RECORDS)
  count!: number;
}

export class GenerateQuickStreamDto extends GenerateDataOptionsDto {
  @IsInt()
  @Min(1)
  @Max(MAX_QUICK_STREAM_RECORDS)
  count!: number;
}
