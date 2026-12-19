import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Response } from 'express';
import { ALLOWED_IMAGE_TYPES } from '../storage/storage.service';
import { Public, Roles } from '../common/decorators/auth.decorators';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import {
  CreateOrganisationDto,
  QueryOrganisationsDto,
  UpdateOrganisationDto,
} from './dto/organisations.dto';
import { OrganisationsService } from './organisations.service';

@ApiTags('organisations')
@ApiBearerAuth('access-token')
@Controller('organisations')
export class OrganisationsController {
  constructor(private readonly organisationsService: OrganisationsService) {}

  @Get()
  @ApiOperation({ summary: 'List collection centres and shelters' })
  list(@Query() query: QueryOrganisationsDto, @CurrentUser() actor: AuthUser) {
    return this.organisationsService.list(query, actor);
  }

  @Public()
  @Get(':id/logo')
  @ApiOperation({ summary: 'Stream an organisation logo' })
  async logo(@Param('id', ParseUUIDPipe) id: string, @Res() response: Response) {
    const file = await this.organisationsService.getLogo(id);
    response.setHeader('Content-Type', file.contentType);
    response.setHeader('Cache-Control', 'public, max-age=3600');
    response.send(file.body);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Read an organisation profile' })
  get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthUser) {
    return this.organisationsService.get(id, actor);
  }

  @Roles(Role.ADMIN)
  @Post()
  @ApiOperation({ summary: 'Create a collection centre or shelter' })
  create(@Body() dto: CreateOrganisationDto, @CurrentUser() actor: AuthUser) {
    return this.organisationsService.create(dto, actor);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an organisation profile' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrganisationDto,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.organisationsService.update(id, dto, actor);
  }

  @Patch(':id/logo')
  @ApiOperation({ summary: 'Upload an organisation logo (PNG, JPEG or WebP, max 2 MB)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
      required: ['file'],
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 2 * 1024 * 1024 },
      fileFilter: (_request, file, callback) => {
        if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
          callback(
            new BadRequestException({
              code: 'INVALID_FILE_TYPE',
              message: 'Upload a PNG, JPEG or WebP image.',
            }),
            false,
          );
          return;
        }
        callback(null, true);
      },
    }),
  )
  uploadLogo(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() actor: AuthUser,
  ) {
    return this.organisationsService.setLogo(id, file, actor);
  }
}
