import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators/auth.decorators';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import {
  QueryVolunteerDeliveriesDto,
  QueryVolunteersDto,
} from './dto/volunteers.dto';
import { VolunteersService } from './volunteers.service';

@ApiTags('volunteers')
@ApiBearerAuth('access-token')
@Controller('volunteers')
export class VolunteersController {
  constructor(private readonly volunteersService: VolunteersService) {}

  @Roles(Role.VOLUNTEER)
  @Get('me/deliveries')
  @ApiOperation({ summary: 'List the current volunteer’s claimed deliveries' })
  myDeliveries(
    @Query() query: QueryVolunteerDeliveriesDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.volunteersService.myDeliveries(actor, query);
  }

  @Roles(Role.VOLUNTEER)
  @Get('me/stats')
  @ApiOperation({ summary: 'Delivery statistics for the current volunteer' })
  myStats(@CurrentUser() actor: AuthUser) {
    return this.volunteersService.myStats(actor);
  }

  @Roles(Role.ADMIN)
  @Get()
  @ApiOperation({ summary: 'List volunteers with activity counts' })
  list(@Query() query: QueryVolunteersDto) {
    return this.volunteersService.listVolunteers(query);
  }
}
