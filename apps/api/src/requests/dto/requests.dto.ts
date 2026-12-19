import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ItemType, Priority, RequestStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export class CreateRequestItemDto {
  @ApiProperty({ enum: ItemType, example: ItemType.BLANKET })
  @IsEnum(ItemType)
  itemType!: ItemType;

  @ApiProperty({ example: 40, minimum: 1, maximum: 100000 })
  @IsInt()
  @Min(1)
  @Max(100_000)
  quantity!: number;
}

export class CreateRequestDto {
  @ApiPropertyOptional({ enum: Priority, default: Priority.NORMAL })
  @IsOptional()
  @IsEnum(Priority)
  priority?: Priority;

  @ApiPropertyOptional({ example: '2026-12-24T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  neededBy?: string;

  @ApiPropertyOptional({ example: 'Two night shelter beds opened this week.' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiProperty({ type: [CreateRequestItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => CreateRequestItemDto)
  items!: CreateRequestItemDto[];
}

export class DecisionDto {
  @ApiPropertyOptional({ example: 'Stock confirmed with the night team.' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class QueryRequestsDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: RequestStatus })
  @IsOptional()
  @IsEnum(RequestStatus)
  status?: RequestStatus;

  @ApiPropertyOptional({ enum: Priority })
  @IsOptional()
  @IsEnum(Priority)
  priority?: Priority;

  @ApiPropertyOptional({ description: 'Admins only' })
  @IsOptional()
  @IsUUID()
  organisationId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 120)
  search?: string;
}
