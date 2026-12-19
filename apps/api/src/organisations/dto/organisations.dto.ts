import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { OrganisationType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { ToBoolean } from '../../common/dto/transforms';

export class CreateOrganisationDto {
  @ApiProperty({ example: 'Northside Collection Hub' })
  @IsString()
  @Length(2, 160)
  name!: string;

  @ApiProperty({ enum: OrganisationType })
  @IsEnum(OrganisationType)
  type!: OrganisationType;

  @ApiProperty({ example: 'Priya Shah' })
  @IsString()
  @Length(2, 120)
  contactName!: string;

  @ApiProperty({ example: 'priya@northside.org' })
  @IsEmail()
  contactEmail!: string;

  @ApiProperty({ example: '+44 161 496 0000' })
  @Matches(/^[+()\-\s\d]{5,30}$/)
  contactPhone!: string;

  @ApiProperty({ example: 'Unit 4, Northside Industrial Estate' })
  @IsString()
  @Length(2, 160)
  addressLine1!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  addressLine2?: string;

  @ApiProperty({ example: 'Manchester' })
  @IsString()
  @Length(2, 80)
  city!: string;

  @ApiPropertyOptional({ example: 'Greater Manchester' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  region?: string;

  @ApiProperty({ example: 'M4 6AJ' })
  @IsString()
  @Length(2, 16)
  postcode!: string;

  @ApiPropertyOptional({ example: 'United Kingdom' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  country?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsLatitude()
  latitude?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsLongitude()
  longitude?: number;
}

export class UpdateOrganisationDto extends PartialType(CreateOrganisationDto) {
  @ApiPropertyOptional({ description: 'Administrators only' })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  isActive?: boolean;
}

export class QueryOrganisationsDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: OrganisationType })
  @IsOptional()
  @IsEnum(OrganisationType)
  type?: OrganisationType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 120)
  search?: string;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  isActive?: boolean;
}
