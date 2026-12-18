import { Module } from '@nestjs/common';
import { SettingsModule } from '../settings/settings.module';
import { AccountingService } from './accounting.service';
import { AnalyticsController } from './analytics.controller';
import { DashboardService } from './dashboard.service';
import { PeriodQueriesService } from './period-queries.service';

/** Dashboard del gerente y reporte para el contador. */
@Module({
  imports: [SettingsModule],
  controllers: [AnalyticsController],
  providers: [PeriodQueriesService, DashboardService, AccountingService],
})
export class AnalyticsModule {}
