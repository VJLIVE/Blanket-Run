import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';

const SELF_SERVICE_ROLES = [Role.COLLECTION_CENTRE, Role.SHELTER, Role.VOLUNTEER];

export class RegisterDto {
  @ApiProperty({ example: 'maya.chen@example.org' })
  @IsEmail({}, { message: 'Enter a valid email address.' })
  @MaxLength(254)
  email!: string;

  @ApiProperty({ example: 'WinterReady123', minLength: 8, maxLength: 72 })
  @IsString()
  @Length(8, 72)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'Password must contain at least one letter and one number.',
  })
  password!: string;

  @ApiProperty({ example: 'Maya Chen' })
  @IsString()
  @Length(2, 120)
  fullName!: string;

  @ApiPropertyOptional({ example: '+44 7700 900123' })
  @IsOptional()
  @Matches(/^[+()\-\s\d]{5,30}$/, { message: 'Enter a valid phone number.' })
  phone?: string;

  @ApiProperty({ enum: SELF_SERVICE_ROLES, example: Role.VOLUNTEER })
  @IsIn(SELF_SERVICE_ROLES, { message: 'Choose a valid role.' })
  role!: Role;

  @ApiPropertyOptional({ example: 'Harbour Light Shelter', description: 'Required for SHELTER and COLLECTION_CENTRE roles.' })
  @IsOptional()
  @IsString()
  @Length(2, 160)
  organisationName?: string;

  @ApiPropertyOptional({ example: 'Jordan Ellis' })
  @IsOptional()
  @IsString()
  @Length(2, 120)
  contactName?: string;

  @ApiPropertyOptional({ example: 'jordan@harbourlight.org' })
  @IsOptional()
  @IsEmail()
  contactEmail?: string;

  @ApiPropertyOptional({ example: '+44 20 7946 0011' })
  @IsOptional()
  @Matches(/^[+()\-\s\d]{5,30}$/)
  contactPhone?: string;

  @ApiPropertyOptional({ example: '14 Quay Street' })
  @IsOptional()
  @IsString()
  @Length(2, 160)
  addressLine1?: string;

  @ApiPropertyOptional({ example: 'Unit 2' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  addressLine2?: string;

  @ApiPropertyOptional({ example: 'Portsmouth' })
  @IsOptional()
  @IsString()
  @Length(2, 80)
  city?: string;

  @ApiPropertyOptional({ example: 'Hampshire' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  region?: string;

  @ApiPropertyOptional({ example: 'PO1 2AB' })
  @IsOptional()
  @IsString()
  @Length(2, 16)
  postcode?: string;
}

export class LoginDto {
  @ApiProperty({ example: 'admin@blanketrun.org' })
  @IsEmail({}, { message: 'Enter a valid email address.' })
  email!: string;

  @ApiProperty({ example: 'Admin123!' })
  @IsString()
  @Length(1, 72)
  password!: string;
}
