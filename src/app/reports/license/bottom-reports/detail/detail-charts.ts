import type { Options } from 'highcharts';
import { toNumber } from '../../../../shared/grid/columns';
import {
  HeatmapColorScale,
  ReportSettings,
} from '../../../../shared/report-state/report-settings.service';
import { LicenseRecord } from '../../shared/report-helpers';
import { licenseHeatmapChart } from '../heatmap/heatmap-chart';
import { DetailParameters, DetailView, holidayRow } from './detail-queries';
import type { LicenseScope } from '../../shared/grouped-reports';
import { utilizationChart, UtilizationChartSettings } from '../utilization/utilization-chart';
import { utilizationStatistics } from '../utilization/utilization-data';
import { historyChart } from '../history/history-chart';

export interface DetailChartOptions extends UtilizationChartSettings {
  percentile: number;
  heatmapMetric: 'peak' | 'average';
  showIssued: boolean;
  showUsed: boolean;
  hiddenBands?: readonly (keyof HeatmapColorScale)[];
  dateDescending?: boolean;
}
export function detailChart(
  view: DetailView,
  records: LicenseRecord[],
  reportOptions: DetailParameters,
  options: DetailChartOptions,
  settings: ReportSettings,
  utilization?: {
    scope: LicenseScope;
    stats: ReturnType<typeof utilizationStatistics>;
    openDay?: (date: string) => void;
  },
): Options {
  const rows =
    reportOptions.workingDays && view !== 'heatmap' && view !== 'utilization' && view !== 'history'
      ? records.filter((row) => !holidayRow(row))
      : records;
  let chart: Options;
  if (view === 'utilization') {
    chart = utilizationChart(
      rows,
      reportOptions.granularity,
      utilization?.scope ?? 'organization',
      options,
      utilization?.stats ?? utilizationStatistics(rows),
      utilization?.openDay,
    );
  } else if (view === 'heatmap') {
    chart = licenseHeatmapChart(rows, settings, options, reportOptions.workingDays);
  } else if (view === 'history') {
    chart = historyChart(rows, options.percentile);
  } else {
    const metrics =
      view === 'checkoutCount'
        ? ['qty_i', 'count']
        : view === 'hours'
          ? [
              'license_hours',
              'used_hours',
              'work_hours',
              'license_hours_used',
              'license_hours_work',
            ]
          : options.percentage
            ? ['p_dp', 'p_wp', 'p_used_hours']
            : ['license_hours', 'used_hours'];
    const availableMetrics = new Set<string>();
    for (const row of rows)
      for (const [key, value] of Object.entries(row))
        if (value !== undefined) availableMetrics.add(key);
    chart = {
      xAxis: {
        categories: rows.map((row) =>
          String(row['date'] ?? row['c_date'] ?? row['month'] ?? row['c_month'] ?? ''),
        ),
      },
      yAxis:
        view === 'checkoutCount'
          ? [{ title: { text: 'Issued' } }, { opposite: true, title: { text: 'Checkout Count' } }]
          : { min: 0, title: { text: options.percentage ? 'Percentage' : 'Hours' } },
      series: metrics
        .filter((metric) => availableMetrics.has(metric))
        .map((metric) => ({
          type: metric === 'count' ? 'column' : 'line',
          name: metric.replaceAll('_', ' '),
          yAxis: metric === 'count' ? 1 : 0,
          data: rows.map((row) => toNumber(row[metric])),
        })),
    };
  }
  return {
    ...chart,
    title: { text: undefined },
    credits: { enabled: false },
    chart: {
      ...chart.chart,
      backgroundColor: '#ffffff',
      plotBackgroundColor: '#ffffff',
      animation: false,
    },
    tooltip: { shared: view !== 'heatmap', ...chart.tooltip },
    exporting: {
      ...chart.exporting,
      enabled: true,
      local: true,
      fallbackToExportServer: false,
      buttons: {
        contextButton: {
          menuItems: [
            'viewFullscreen',
            'printChart',
            'separator',
            'downloadPNG',
            'downloadJPEG',
            'downloadSVG',
            'downloadCSV',
            'downloadXLS',
          ],
        },
      },
    },
    plotOptions: {
      ...chart.plotOptions,
      series: {
        ...chart.plotOptions?.series,
        dataLabels: {
          ...chart.plotOptions?.series?.dataLabels,
          enabled: options.labels,
          allowOverlap: options.overlap,
        },
      },
    },
  };
}
