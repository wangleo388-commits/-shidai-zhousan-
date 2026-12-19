import { Controller, Get } from '@nestjs/common';
import type { PublicSettingsResponse } from '@shared/api.interface';
import { SettingsService } from './settings.service';

@Controller('api/settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get('public')
  getPublicSettings(): Promise<PublicSettingsResponse> {
    return this.settingsService.getPublicSettings();
  }
}
