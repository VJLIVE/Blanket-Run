import { ApiPropertyOptional } from '@nestjs/swagger';
import { DeliveryStatus } from '@prisma/client';
import {
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export class QueryDeliveriesDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: DeliveryStatus })
  @IsOptional()
  @IsEnum(DeliveryStatus)
  status?: DeliveryStatus;

  @ApiPropertyOptional({ description: 'Search reference, request, organisation or city' })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  search?: string;
}

export class UpdateDeliveryStatusDto {
  @ApiPropertyOptional({
    enum: ['PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED'],
    description: 'The next status for this delivery.',
  })
  @IsIn(['PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED'])
  status!: 'PICKED_UP' | 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED';

  @ApiPropertyOptional({ example: 'Handed to the shelter night coordinator.' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
