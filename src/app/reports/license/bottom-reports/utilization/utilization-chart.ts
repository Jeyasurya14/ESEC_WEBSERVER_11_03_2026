import type { Options, SeriesLineOptions, XAxisOptions, YAxisPlotLinesOptions } from 'highcharts';
import { formatNumber, toNumber } from '../../../../shared/grid/columns';
import { formatDate, MONTHS, parseDate } from '../../../../shared/utils/dates';
import type { LicenseScope } from '../../shared/grouped-reports';
import type { LicenseRecord } from '../../shared/report-helpers';
import {
  UTILIZATION_PERIODS,
  UTILIZATION_SERIES,
  UtilizationPeriod,
  UtilizationSeriesId,
  utilizationHoliday,
  utilizationStatistics,
} from './utilization-data';

export interface UtilizationChartSettings {
  percentage: boolean;
  visible: readonly UtilizationSeriesId[];
  labels: boolean;
  overlap: boolean;
}

interface UtilizationPlot {
  series: NonNullable<Options['series']>;
  plotLines: YAxisPlotLinesOptions[];
}

type UtilizationStats = ReturnType<typeof utilizationStatistics>;
type CalendarPeriod = Exclude<UtilizationPeriod, 'scatter'>;

export function utilizationChart(
  rows: readonly LicenseRecord[],
  period: UtilizationPeriod,
  scope: LicenseScope,
  settings: UtilizationChartSettings,
  stats: UtilizationStats,
  openDay?: (date: string) => void,
): Options {
  const { percentage, labels, overlap } = settings;
  const scatter = period === 'scatter';
  const xAxis = scatter ? scatterAxis() : calendarAxis(rows, period);
  const { series, plotLines } = scatter
    ? scatterPlot(rows, settings, stats)
    : calendarPlot(rows, period, scope, settings, stats);
  return {
    chart: { zooming: { type: 'x' }, panning: { enabled: true, type: 'x' }, panKey: 'shift' },
    legend: { enabled: scatter },
    xAxis,
    yAxis: {
      min: 0,
      softMax: percentage ? 100 : undefined,
      title: { text: percentage ? 'Utilization (%)' : 'Utilization' },
      labels: { format: percentage ? '{value}%' : '{value}' },
      plotLines,
    },
    tooltip: { shared: false, valueSuffix: percentage ? '%' : '' },
    plotOptions: {
      series: {
        marker: { enabled: true, radius: scatter ? 2 : 3 },
        ...(openDay
          ? {
              cursor: 'pointer',
              point: {
                events: {
                  click() {
                    const value = utilizationDateLabel(rows[this.x]?.['date']);
                    if (value) openDay(value);
                  },
                },
              },
            }
          : {}),
        dataLabels: {
          enabled: labels,
          allowOverlap: overlap,
          style: { textOutline: 'none' },
          formatter() {
            return this.y !== this.series.data[this.index - 1]?.y
              ? formatNumber(this.y)
              : undefined;
          },
        },
      },
    },
    series,
  };
}

function calendarPlot(
  rows: readonly LicenseRecord[],
  period: CalendarPeriod,
  scope: LicenseScope,
  { percentage, visible }: UtilizationChartSettings,
  stats: UtilizationStats,
): UtilizationPlot {
  const selected = new Set(visible);
  const series: UtilizationPlot['series'] = [];
  const plotLines: YAxisPlotLinesOptions[] = [];
  for (const { id, color, mean } of UTILIZATION_SERIES) {
    if (id === 'ISSUED' && percentage) continue;
    const field = utilizationField(id, scope, percentage);
    const meanValue = mean ? metricValue(stats, id, percentage) : null;
    const isVisible = selected.has(id);
    if (mean && meanValue !== null && isVisible) {
      plotLines.push({
        value: meanValue,
        color: 'transparent',
        width: 1,
        zIndex: 3,
        label: { text: id, align: 'right', x: -6 },
      });
    }
    const line = mean || id === 'ISSUED' || id === 'USER' || period === 'date' || period === 'week';
    series.push({
      type: line ? 'line' : 'column',
      id,
      name: calendarSeriesName(id, scope),
      color,
      visible: isVisible,
      data: rows.map((row) => (mean ? meanValue : toNumber(row[field]))),
      ...(mean ? { marker: { enabled: false } } : {}),
    });
  }
  return { series, plotLines };
}

function calendarSeriesName(id: UtilizationSeriesId, scope: LicenseScope): string {
  if (id === 'USER') return 'DISTINCT USER';
  return id === 'ISSUED' && scope === 'group' ? 'RESERVED' : id;
}

function utilizationField(
  id: UtilizationSeriesId,
  scope: LicenseScope,
  percentage: boolean,
): string {
  if (id === 'ISSUED') return capacityField(scope);
  if (id === 'USER') return percentage ? 'p_c_user' : 'c_user';
  return `${percentage ? 'p' : 'qty'}_${id.toLowerCase()}`;
}

function capacityField(scope: LicenseScope): 'qty_r' | 'qty_i' {
  return scope === 'group' ? 'qty_r' : 'qty_i';
}

function metricValue(
  stats: UtilizationStats,
  id: UtilizationSeriesId,
  percentage: boolean,
): number | null {
  if (id === 'ISSUED' || id === 'USER') return null;
  const stat = stats.metrics.get(id);
  return (percentage ? stat?.percent : stat?.value) ?? null;
}

function scatterPlot(
  rows: readonly LicenseRecord[],
  { percentage, visible }: UtilizationChartSettings,
  stats: UtilizationStats,
): UtilizationPlot {
  const selected = new Set(visible);
  const field = percentage ? 'p_qty_u' : 'qty_u';
  const series: UtilizationPlot['series'] = [
    {
      type: 'scatter',
      name: 'Utilization',
      data: scatterPoints(
        rows.filter((row) => !utilizationHoliday(row)),
        field,
      ),
      color: '#1414e1',
    },
    {
      type: 'scatter',
      name: 'Holiday',
      data: scatterPoints(rows.filter(utilizationHoliday), field),
      color: '#dc2626',
    },
  ];
  const plotLines: YAxisPlotLinesOptions[] = [];
  for (const { id, color } of UTILIZATION_SERIES) {
    if (id === 'ISSUED') {
      if (!percentage) {
        series.push({
          type: 'scatter',
          id,
          name: id,
          color,
          visible: selected.has(id),
          data: scatterPoints(rows, 'qty_i'),
        });
      }
      continue;
    }
    if (id === 'USER' || !selected.has(id)) continue;
    const value = metricValue(stats, id, percentage);
    if (value !== null) plotLines.push({ value, color, width: 2, zIndex: 3, label: { text: id } });
  }
  return { series, plotLines };
}

function scatterAxis(): XAxisOptions {
  return {
    title: { text: 'Time (HH:mm)' },
    min: 0,
    max: 1440,
    tickInterval: 30,
    labels: {
      formatter() {
        const minutes = Number(this.value);
        return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
      },
    },
  };
}

function calendarAxis(rows: readonly LicenseRecord[], period: CalendarPeriod): XAxisOptions {
  const holidayRows = new Set<number>();
  if (period === 'date') {
    rows.forEach((row, index) => {
      if (utilizationHoliday(row)) holidayRows.add(index);
    });
  }
  return {
    title: { text: UTILIZATION_PERIODS[period] },
    crosshair: true,
    categories: rows.map((row) => utilizationDateLabel(row['date'], period)),
    labels: {
      formatter() {
        const label = String(this.value)
          .replaceAll('&', '&amp;')
          .replaceAll('<', '&lt;')
          .replaceAll('>', '&gt;');
        return holidayRows.has(this.pos) ? `<span style="color:#dc2626">${label}</span>` : label;
      },
    },
  };
}

function utilizationDateLabel(value: unknown, period: UtilizationPeriod = 'date'): string {
  const normalized = typeof value === 'string' ? value.split('T')[0] : value;
  const date = parseDate(normalized);
  if (date && period === 'month') return `${MONTHS[date.getMonth()]}-${date.getFullYear()}`;
  if (date && period === 'year') return String(date.getFullYear());
  return formatDate(normalized);
}

function scatterPoints(rows: readonly LicenseRecord[], field: string): [number, number][] {
  const points: [number, number][] = [];
  for (const row of rows) {
    const time = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(String(row['c_time'] ?? ''));
    const value = toNumber(row[field]);
    if (time && value !== null) points.push([Number(time[1]) * 60 + Number(time[2]), value]);
  }
  return points;
}

export function utilizationComparisonChart(
  rows: readonly LicenseRecord[],
  scope: LicenseScope,
): Options {
  const days = new Map<string, { holiday: boolean; points: Map<string, number | null> }>();
  const capacity = new Map<string, number | null>();
  const field = capacityField(scope);
  for (const row of rows) {
    const date = utilizationDateLabel(row['c_date']);
    const time = typeof row['c_time'] === 'string' ? row['c_time'] : '';
    if (!date || !time) continue;
    let day = days.get(date);
    if (!day) {
      day = { holiday: utilizationHoliday(row), points: new Map() };
      days.set(date, day);
    }
    day.points.set(time, toNumber(row['qty_u']));
    capacity.set(time, toNumber(row[field]));
  }
  const categories = [...capacity.keys()].sort((first, second) => first.localeCompare(second));
  const series: SeriesLineOptions[] = [...days].map(([name, day], index) => ({
    type: 'line',
    name: day.holiday ? `${name} (Holiday)` : name,
    visible: index === 0,
    data: categories.map((time) => day.points.get(time) ?? null),
  }));
  series.push({
    type: 'line',
    name: scope === 'group' ? 'Reserved' : 'Issued',
    color: '#8e44ad',
    visible: false,
    data: categories.map((time) => capacity.get(time) ?? null),
  });
  return {
    chart: { backgroundColor: '#ffffff', zooming: { type: 'x' }, animation: false },
    title: { text: undefined },
    credits: { enabled: false },
    xAxis: { categories, title: { text: 'Time' } },
    yAxis: { min: 0, title: { text: 'Qty' } },
    plotOptions: { line: { connectNulls: true } },
    exporting: { enabled: true, local: true, fallbackToExportServer: false },
    series,
  };
}
