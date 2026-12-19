import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type {
  PenNameItem,
  PenNameListResponse,
  PublicPenNameListResponse,
} from '@shared/api.interface';
import { AppAuthGuard } from '@server/modules/auth/auth.guard';
import { CurrentAppUser } from '@server/modules/auth/current-app-user.decorator';
import type { AppUserContext } from '@server/modules/auth/auth.types';
import {
  CreatePenNameDto,
  DeletePenNameDto,
  UpdatePenNameDto,
} from './pen-names.dto';
import { PenNamesService } from './pen-names.service';

@Controller('api/pen-names')
export class PenNamesController {
  constructor(private readonly penNamesService: PenNamesService) {}

  @Get()
  async listPublic(): Promise<PublicPenNameListResponse> {
    return { items: await this.penNamesService.listPublic() };
  }

  @Get('mine')
  @UseGuards(AppAuthGuard)
  async listMine(
    @CurrentAppUser() user: AppUserContext,
  ): Promise<PenNameListResponse> {
    return { items: await this.penNamesService.listMine(user.id) };
  }

  @Post()
  @UseGuards(AppAuthGuard)
  create(
    @CurrentAppUser() user: AppUserContext,
    @Body() dto: CreatePenNameDto,
  ): Promise<PenNameItem> {
    return this.penNamesService.create(user, dto.name);
  }

  @Patch(':id')
  @UseGuards(AppAuthGuard)
  rename(
    @CurrentAppUser() user: AppUserContext,
    @Param('id') id: string,
    @Body() dto: UpdatePenNameDto,
  ): Promise<PenNameItem> {
    return this.penNamesService.rename(user, id, dto.name);
  }

  @Delete(':id')
  @UseGuards(AppAuthGuard)
  remove(
    @CurrentAppUser() user: AppUserContext,
    @Param('id') id: string,
    @Body() dto: DeletePenNameDto,
  ): Promise<{ id: string }> {
    return this.penNamesService.remove(user, id, dto.migrateToPenNameId);
  }
}
