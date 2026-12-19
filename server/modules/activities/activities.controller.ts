import { Controller, Get } from '@nestjs/common';
import type { ActivityListResponse } from '@shared/api.interface';
import { ActivitiesService } from './activities.service';

@Controller('api/activities')
export class ActivitiesController {
  constructor(private readonly activitiesService: ActivitiesService) {}

  @Get()
  async list(): Promise<ActivityListResponse> {
    return { items: await this.activitiesService.listPublic() };
  }
}
