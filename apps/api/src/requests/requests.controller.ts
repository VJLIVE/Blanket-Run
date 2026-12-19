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
import {
  CreateRequestDto,
  DecisionDto,
  QueryRequestsDto,
} from './dto/requests.dto';
import { RequestsService } from './requests.service';

@ApiTags('requests')
@ApiBearerAuth('access-token')
@Controller('requests')
export class RequestsController {
  constructor(private readonly requestsService: RequestsService) {}

  @Roles(Role.ADMIN, Role.SHELTER, Role.COLLECTION_CENTRE)
  @Get()
  @ApiOperation({ summary: 'List requests visible to the current role' })
  list(@Query() query: QueryRequestsDto, @CurrentUser() actor: AuthUser) {
    return this.requestsService.list(query, actor);
  }

  @Roles(Role.ADMIN, Role.SHELTER, Role.COLLECTION_CENTRE)
  @Get(':id')
  @ApiOperation({ summary: 'Read a request with items, allocations and deliveries' })
  get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthUser) {
    return this.requestsService.get(id, actor);
  }

  @Roles(Role.SHELTER)
  @Post()
  @ApiOperation({ summary: 'Submit a multi-item supply request' })
  create(@Body() dto: CreateRequestDto, @CurrentUser() actor: AuthUser) {
    return this.requestsService.create(dto, actor);
  }

  @Roles(Role.ADMIN, Role.COLLECTION_CENTRE)
  @Post(':id/approve')
  @HttpCode(200)
  @ApiOperation({ summary: 'Approve a pending request' })
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecisionDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.requestsService.approve(id, dto, actor);
  }

  @Roles(Role.ADMIN, Role.COLLECTION_CENTRE)
  @Post(':id/reject')
  @HttpCode(200)
  @ApiOperation({ summary: 'Reject a pending request with a reason' })
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DecisionDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.requestsService.reject(id, dto, actor);
  }

  @Roles(Role.SHELTER)
  @Post(':id/cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cancel a pending or approved request' })
  cancel(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthUser) {
    return this.requestsService.cancel(id, actor);
  }
}
