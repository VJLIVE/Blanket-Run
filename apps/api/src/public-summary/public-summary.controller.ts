import { Controller, Get, Header } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/auth.decorators';
import { PublicSummaryService } from './public-summary.service';

@ApiTags('public')
@Controller('public')
export class PublicSummaryController {
  constructor(private readonly publicSummaryService: PublicSummaryService) {}

  @Public()
  @Get('summary')
  @Header('Cache-Control', 'public, max-age=60, s-maxage=120')
  @ApiOperation({
    summary: 'Aggregate network totals and recent completed handovers',
    description:
      'Public, organisation-anonymous view used by the landing page. Contains no personal data or organisation names.',
  })
  @ApiOkResponse({ description: 'Network totals and up to five recent completed deliveries' })
  summary() {
    return this.publicSummaryService.getSummary();
  }
}
