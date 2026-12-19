import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ItemType } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { ToBoolean } from '../../common/dto/transforms';

export class CreateInventoryDto {
  @ApiProperty({ enum: ItemType, example: ItemType.BLANKET })
  @IsEnum(ItemType)
  itemType!: ItemType;

  @ApiPropertyOptional({ example: 'Single / adult', default: '' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  variant?: string;

  @ApiPropertyOptional({ example: 'Washed, folded and bagged.' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiProperty({ example: 120, minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  totalQuantity!: number;

  @ApiPropertyOptional({ example: 10, minimum: 0, default: 5 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  lowStockThreshold?: number;

  @ApiPropertyOptional({ description: 'Admins only. Collection centres use their own organisation.' })
  @IsOptional()
  @IsUUID()
  organisationId?: string;
}

export class UpdateInventoryDto {
  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  totalQuantity?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(80)
  variant?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  lowStockThreshold?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class QueryInventoryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  organisationId?: string;

  @ApiPropertyOptional({ enum: ItemType })
  @IsOptional()
  @IsEnum(ItemType)
  itemType?: ItemType;

  @ApiPropertyOptional({ description: 'Search variant, description or organisation' })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  search?: string;

  @ApiPropertyOptional({ type: Boolean, description: 'Only rows with available stock' })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  availableOnly?: boolean;

  @ApiPropertyOptional({ type: Boolean, description: 'Include deactivated rows (admins only)' })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  includeInactive?: boolean;
}
