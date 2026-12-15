import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { GeneratorService } from './generator.service';
import {
  GenerateDataDto,
  GenerateQuickStreamDto,
} from './dto/generate-data.dto';
import { GenerateCustomDto } from './dto/generate-custom.dto';
import { writeNdjson } from './write-ndjson';
import { EplSeasonQueryDto } from './dto/epl-season-query.dto';

@Controller('generate')
export class GeneratorController {
  constructor(private readonly generatorService: GeneratorService) {}

  @Get('epl/season')
  getEplSeason(@Query() query: EplSeasonQueryDto) {
    return this.generatorService.getEplSeason(query.locale ?? 'en');
  }

  @Post()
  @HttpCode(200)
  generate(@Body() body: GenerateDataDto) {
    return this.generatorService.generate(
      body.count,
      body.preset,
      body.locale ?? 'en',
    );
  }

  @Post('custom')
  @HttpCode(200)
  generateCustom(@Body() body: GenerateCustomDto) {
    return this.generatorService.generateCustom(
      body.count,
      body.fields,
      body.locale ?? 'en',
    );
  }

  @Post('quick/stream')
  @HttpCode(200)
  async generateQuickStream(
    @Body() body: GenerateQuickStreamDto,
    @Res() res: Response,
  ) {
    const batches = this.generatorService.generateQuickBatches(
      body.count,
      body.preset,
      body.locale ?? 'en',
    );

    await writeNdjson(res, batches, body.count);
  }

  @Post('custom/stream')
  @HttpCode(200)
  async generateCustomStream(
    @Body() body: GenerateCustomDto,
    @Res() res: Response,
  ) {
    const batches = this.generatorService.generateCustomBatches(
      body.count,
      body.fields,
      body.locale ?? 'en',
    );
    await writeNdjson(res, batches, body.count);
  }
}
