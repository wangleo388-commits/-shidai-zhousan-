import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';

import { AdminGuard } from '../auth/auth.guard';
import type { UpdateVirtualUserSettingsRequest } from '@shared/api.interface';
import { VirtualUsersService } from './virtual-users.service';

@Controller('api/admin/virtual-users')
@UseGuards(AdminGuard)
export class VirtualUsersController {
  constructor(private readonly virtualUsersService: VirtualUsersService) {}

  @Get()
  overview() {
    return this.virtualUsersService.getOverview();
  }

  @Post('generate')
  generate() {
    return this.virtualUsersService.generate();
  }

  @Patch('settings')
  updateSettings(@Body() body: UpdateVirtualUserSettingsRequest) {
    return this.virtualUsersService.updateSettings(body ?? {});
  }

  @Post('run')
  run() {
    return this.virtualUsersService.run(true);
  }

  @Post('boost')
  boostAll() {
    return this.virtualUsersService.boostAll();
  }

  @Delete('data')
  clearData() {
    return this.virtualUsersService.clearData();
  }

  @Delete()
  reset() {
    return this.virtualUsersService.resetUsers();
  }
}
