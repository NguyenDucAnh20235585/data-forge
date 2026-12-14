import { IsIn, IsOptional } from 'class-validator';
import type { DataLocale } from '../faker-locale';

export class EplSeasonQueryDto {
  @IsOptional()
  @IsIn(['en', 'vi', 'ja'])
  locale?: DataLocale;
}
