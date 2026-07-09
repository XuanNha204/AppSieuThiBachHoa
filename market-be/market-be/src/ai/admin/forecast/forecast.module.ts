/**
 * Forecast Module
 * Smart Forecast Engine — multi-layer prediction system.
 *
 * Components:
 * - ForecastEngineService: core forecasting (WMA + EWMA + anomaly detection)
 * - TrendAnalysisService: weighted trend + growth analysis
 * - SeasonalityService: day-of-week seasonality
 * - RiskAnalysisService: inventory + business risk
 */

import { Module } from '@nestjs/common';
import { ForecastEngineService } from './forecast-engine.service';
import { TrendAnalysisService } from './trend-analysis.service';
import { SeasonalityService } from './seasonality.service';
import { RiskAnalysisService } from './risk-analysis.service';

@Module({
  providers: [
    TrendAnalysisService,
    SeasonalityService,
    RiskAnalysisService,
    ForecastEngineService, // depends on the above three
  ],
  exports: [
    ForecastEngineService,
    TrendAnalysisService,
    SeasonalityService,
    RiskAnalysisService,
  ],
})
export class ForecastModule {}
