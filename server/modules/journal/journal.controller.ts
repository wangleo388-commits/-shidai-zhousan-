import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';

import { AdminGuard } from '../auth/auth.guard';
import { JournalService } from './journal.service';
import type { SaveJournalIssueRequest } from '@shared/api.interface';

interface PdfFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

@Controller('api/journal-issues')
export class JournalController {
  constructor(private readonly journalService: JournalService) {}

  @Get()
  list() {
    return this.journalService.listPublished();
  }

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.journalService.getPublishedDetail(id);
  }
}

@Controller('api/admin/journal-issues')
@UseGuards(AdminGuard)
export class AdminJournalController {
  constructor(private readonly journalService: JournalService) {}

  @Get()
  listAll() {
    return this.journalService.listAll();
  }

  @Get('article-options')
  articleOptions(@Query('search') search?: string) {
    return this.journalService.listArticleOptions(search);
  }

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.journalService.getAdminDetail(id);
  }

  @Post('pdf')
  @UseInterceptors(FileInterceptor('file'))
  uploadPdf(@UploadedFile() file: PdfFile | undefined) {
    return this.journalService.savePdf(file);
  }

  @Post()
  create(@Body() body: SaveJournalIssueRequest) {
    return this.journalService.create(body);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() body: SaveJournalIssueRequest,
  ) {
    return this.journalService.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.journalService.remove(id);
  }
}
