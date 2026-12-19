import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators/auth.decorators';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { QueryDeliveriesDto, UpdateDeliveryStatusDto } from './dto/deliveries.dto';
import { DeliveriesService } from './deliveries.service';

@ApiTags('deliveries')
@ApiBearerAuth('access-token')
@Controller('deliveries')
export class DeliveriesController {
  constructor(private readonly deliveriesService: DeliveriesService) {}

  @Get()
  @ApiOperation({ summary: 'List delivery tasks scoped to the current role' })
  list(@Query() query: QueryDeliveriesDto, @CurrentUser() actor: AuthUser) {
    return this.deliveriesService.list(query, actor);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Read a delivery with its status timeline' })
  get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthUser) {
    return this.deliveriesService.get(id, actor);
  }

  @Roles(Role.VOLUNTEER)
  @Post(':id/claim')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Atomically claim an available delivery task',
    description:
      'Concurrent claims are resolved by a single conditional UPDATE. Exactly one volunteer succeeds; all others receive 409 Conflict.',
  })
  claim(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthUser) {
    return this.deliveriesService.claim(id, actor);
  }

  @Roles(Role.VOLUNTEER, Role.ADMIN, Role.COLLECTION_CENTRE)
  @Post(':id/status')
  @HttpCode(200)
  @ApiOperation({ summary: 'Advance or cancel a delivery with validated transitions' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDeliveryStatusDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.deliveriesService.updateStatus(id, dto, actor);
  }
}
