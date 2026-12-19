import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export class AllocateRequestDto {
  @ApiPropertyOptional({
    description:
      'Restrict allocation to a single collection centre. Administrators only; collection centres always allocate from their own stock.',
  })
  @IsOptional()
  @IsUUID()
  organisationId?: string;
}

export class QueryAllocationsDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  requestId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  organisationId?: string;
}
