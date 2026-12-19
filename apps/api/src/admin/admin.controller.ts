import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Roles } from '../common/decorators/auth.decorators';
import { AuditService } from '../audit/audit.service';
import { QueryAuditLogsDto } from './dto/admin.dto';

@ApiTags('admin')
@ApiBearerAuth('access-token')
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly auditService: AuditService) {}

  @Get('audit-logs')
  @ApiOperation({ summary: 'List operational audit events' })
  auditLogs(@Query() query: QueryAuditLogsDto) {
    return this.auditService.list(query);
  }
}
