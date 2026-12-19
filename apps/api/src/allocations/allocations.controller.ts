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
import { AllocationsService } from './allocations.service';
import { AllocateRequestDto, QueryAllocationsDto } from './dto/allocations.dto';

@ApiTags('allocations')
@ApiBearerAuth('access-token')
@Controller('allocations')
export class AllocationsController {
  constructor(private readonly allocationsService: AllocationsService) {}

  @Roles(Role.ADMIN, Role.COLLECTION_CENTRE, Role.SHELTER)
  @Get()
  @ApiOperation({ summary: 'List stock allocations visible to the current role' })
  list(@Query() query: QueryAllocationsDto, @CurrentUser() actor: AuthUser) {
    return this.allocationsService.list(query, actor);
  }

  @Roles(Role.ADMIN, Role.COLLECTION_CENTRE)
  @Post('request/:requestId')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Atomically reserve stock and generate delivery tasks for an approved request',
    description:
      'Locks the request and candidate inventory rows, validates availability, reserves stock atomically and rolls back entirely if any line cannot be filled.',
  })
  allocate(
    @Param('requestId', ParseUUIDPipe) requestId: string,
    @Body() dto: AllocateRequestDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.allocationsService.allocateRequest(requestId, dto, actor);
  }
}
