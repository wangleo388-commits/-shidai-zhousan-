import { Controller, Get, Param } from '@nestjs/common';
import type { UserProfileResponse } from '@shared/api.interface';
import { UsersService } from './users.service';

@Controller('api/users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get(':id/profile')
  getProfile(@Param('id') id: string): Promise<UserProfileResponse> {
    return this.usersService.getPublicProfile(id);
  }
}
