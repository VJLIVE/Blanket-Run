import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators/auth.decorators';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import {
  CreateInventoryDto,
  QueryInventoryDto,
  UpdateInventoryDto,
} from './dto/inventory.dto';
import { InventoryService } from './inventory.service';

@ApiTags('inventory')
@ApiBearerAuth('access-token')
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Get()
  @ApiOperation({ summary: 'List published inventory with availability' })
  list(@Query() query: QueryInventoryDto, @CurrentUser() actor: AuthUser) {
    return this.inventoryService.list(query, actor);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Read a single inventory item' })
  get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthUser) {
    return this.inventoryService.get(id, actor);
  }

  @Roles(Role.ADMIN, Role.COLLECTION_CENTRE)
  @Post()
  @ApiOperation({ summary: 'Publish a new inventory item' })
  create(@Body() dto: CreateInventoryDto, @CurrentUser() actor: AuthUser) {
    return this.inventoryService.create(dto, actor);
  }

  @Roles(Role.ADMIN, Role.COLLECTION_CENTRE)
  @Patch(':id')
  @ApiOperation({ summary: 'Update inventory quantities or details' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateInventoryDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.inventoryService.update(id, dto, actor);
  }

  @Roles(Role.ADMIN, Role.COLLECTION_CENTRE)
  @Delete(':id')
  @ApiOperation({ summary: 'Remove an unused inventory item' })
  remove(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthUser) {
    return this.inventoryService.remove(id, actor);
  }
}
