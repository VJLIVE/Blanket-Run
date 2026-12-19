import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { Public } from '../common/decorators/auth.decorators';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Readiness probe including a database round-trip' })
  @ApiOkResponse({ description: 'Service is ready to serve traffic.' })
  async ready() {
    const startedAt = Date.now();
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException({
        code: 'DATABASE_UNAVAILABLE',
        message: 'The database is not reachable.',
      });
    }
    return {
      status: 'ok',
      database: 'up',
      databaseLatencyMs: Date.now() - startedAt,
      uptimeSeconds: Math.round(process.uptime()),
      version: process.env.APP_VERSION ?? '1.0.0',
      environment: process.env.NODE_ENV ?? 'development',
    };
  }

  @Public()
  @Get('live')
  @ApiOperation({ summary: 'Liveness probe without external dependencies' })
  live() {
    return { status: 'ok', uptimeSeconds: Math.round(process.uptime()) };
  }
}
