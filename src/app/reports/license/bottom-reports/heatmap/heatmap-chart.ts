import { heatmapChartOptions } from '../../../../shared/heatmap/heatmap-options';
import type { ReportSettings } from '../../../../shared/report-state/report-settings.service';
import type { LicenseRecord } from '../../shared/report-helpers';
import type { DetailChartOptions } from '../detail/detail-charts';

export function licenseHeatmapChart(
  rows: LicenseRecord[],
  settings: ReportSettings,
  options: DetailChartOptions,
  workingDaysOnly: boolean,
) {
  return heatmapChartOptions(rows, settings.heatmapColors, {
    metric: options.heatmapMetric,
    showIssued: options.showIssued,
    showUsed: options.showUsed,
    hiddenBands: options.hiddenBands,
    zeroHiddenBands: true,
    dateDescending: options.dateDescending,
    workingDaysOnly,
  });
}
