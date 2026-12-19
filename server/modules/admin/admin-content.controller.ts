import {
  Body,
  Controller,
  Delete,
  Param,
  Patch,
  UseGuards,
} from '@nestjs/common';
import type { SubjournalSummary } from '@shared/api.interface';
import { AdminGuard } from '@server/modules/auth/auth.guard';
import { AdminUpdateSubjournalDto } from '@server/modules/subjournals/subjournals.dto';
import { SubjournalsService } from '@server/modules/subjournals/subjournals.service';

@Controller('api/admin')
@UseGuards(AdminGuard)
export class AdminContentController {
  constructor(private readonly subjournalsService: SubjournalsService) {}

  @Patch('subjournals/:id')
  updateSubjournal(
    @Param('id') id: string,
    @Body() dto: AdminUpdateSubjournalDto,
  ): Promise<SubjournalSummary> {
    return this.subjournalsService.adminUpdate(id, dto);
  }

  @Delete('subjournals/:id')
  removeSubjournal(@Param('id') id: string): Promise<{ id: string }> {
    return this.subjournalsService.adminRemove(id);
  }
}
