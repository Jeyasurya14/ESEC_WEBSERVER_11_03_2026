import type { Options } from 'highcharts';
import type { DropdownOption } from '../filters/dropdown';
import { toNumber } from '../grid/columns';

export type ChartRow = Readonly<Record<string, unknown>>;

export interface MetricChartConfig {
  excludedFields: ReadonlySet<string>;
  preferredFields: ReadonlySet<string>;
  category: (row: ChartRow, index: number) => string;
  series: (row: ChartRow, metric: string) => string;
}

export function chartRows(rows: readonly ChartRow[], searchText: string): readonly ChartRow[] {
  const search = searchText.trim().toLowerCase();
  return search
    ? rows.filter((row) => Object.values(row).join(' ').toLowerCase().includes(search))
    : rows;
}

export function chartMetrics(
  rows: readonly ChartRow[],
  excludedFields: ReadonlySet<string>,
): DropdownOption[] {
  const fields = new Set<string>();
  const numericFields = new Set<string>();
  for (const row of rows) {
    for (const [field, value] of Object.entries(row)) {
      if (excludedFields.has(field)) continue;
      fields.add(field);
      if (value !== '' && value !== null && value !== undefined && Number.isFinite(Number(value)))
        numericFields.add(field);
    }
  }
  return [...fields]
    .filter((field) => numericFields.has(field))
    .map((value) => ({ value, label: value.replaceAll('_', ' ').toUpperCase() }));
}

export function chartMetric(
  metrics: readonly DropdownOption[],
  selected: string,
  preferredFields: ReadonlySet<string>,
): string {
  let preferred = '';
  for (const { value } of metrics) {
    if (value === selected) return selected;
    if (!preferred && preferredFields.has(value)) preferred = value;
  }
  return preferred || metrics[0]?.value || '';
}

export function metricLineChart(
  rows: readonly ChartRow[],
  field: string,
  config: Pick<MetricChartConfig, 'category' | 'series'>,
): Options {
  const categories = new Set<string>();
  const valuesBySeries = new Map<string, Map<string, number | null>>();
  for (const [index, row] of rows.entries()) {
    const category = config.category(row, index);
    const series = config.series(row, field);
    categories.add(category);
    const values = valuesBySeries.get(series) ?? new Map<string, number | null>();
    if (!values.has(category)) values.set(category, toNumber(row[field]));
    valuesBySeries.set(series, values);
  }
  const labels = [...categories];
  return {
    chart: { type: 'line' },
    title: { text: undefined },
    xAxis: { categories: labels },
    yAxis: { title: { text: field.replaceAll('_', ' ').toUpperCase() }, min: 0 },
    series: [...valuesBySeries].map(([name, values]) => ({
      type: 'line',
      name,
      data: labels.map((category) => values.get(category) ?? null),
    })),
  } satisfies Options;
}
