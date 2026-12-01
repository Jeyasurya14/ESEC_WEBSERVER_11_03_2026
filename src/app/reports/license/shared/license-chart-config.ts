import type { MetricChartConfig } from '../../../shared/charts/metric-chart.utils';

export const LICENSE_CHART_CONFIG = {
  excludedFields: new Set(['sno', 'c_hour']),
  preferredFields: new Set(['qty_dp', 'p_qty_p', 'du', 'du_q']),
  category: (row, index) =>
    String(row['c_date'] ?? row['date'] ?? row['lic_name'] ?? row['server'] ?? index + 1),
  series: (row, metric) =>
    row['c_date'] || row['date']
      ? [row['server'], row['lic_name']].filter(Boolean).join(' / ') || metric
      : String(row['server'] || metric),
} satisfies MetricChartConfig;
