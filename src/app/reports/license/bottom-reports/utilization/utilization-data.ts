import { sqlString } from '../../../../core/api/api.service';
import { literal } from '../../../../core/utils/data';
import { formatNumber, toNumber } from '../../../../shared/grid/columns';
import {
  ReportDates,
  ReportTimes,
  validReportDates,
} from '../../../../shared/report-state/report-controls';
import { formatSqlDate, parseDate } from '../../../../shared/utils/dates';
import type { OrganizationRow } from '../../organization/organization.data';
import { licenseReportIdentity, type LicenseScope } from '../../shared/grouped-reports';
import type { LicenseRecord } from '../../shared/report-helpers';
import { SUMMARY_SERIES } from '../summary/license-summary.data';
import type { UsageOption } from '../../../../shared/filters/option-filter';

export const UTILIZATION_PERIODS = literal({
  date: 'Date',
  week: 'Week',
  month: 'Month',
  qtr: 'Quarter',
  year: 'Year',
  scatter: 'Scatter',
});
export type UtilizationPeriod = keyof typeof UTILIZATION_PERIODS;
export type UtilizationSeriesId = UsageOption | 'USER' | 'ISSUED';
export type UtilizationWindow = ReportDates & ReportTimes;

export const UTILIZATION_SERIES: readonly {
  id: UtilizationSeriesId;
  label: string;
  color: string;
  mean?: boolean;
}[] = [...SUMMARY_SERIES, { id: 'USER', label: 'Distinct User', color: '#2c666e' }];
export const DEFAULT_UTILIZATION_SERIES: readonly UtilizationSeriesId[] = ['DP', 'ISSUED'];
const MONTHS_PER_PERIOD = { month: 1, qtr: 3, year: 12 };

export function utilizationDates(period: UtilizationPeriod, dates: ReportDates): ReportDates {
  const start = parseDate(dates.start);
  const end = parseDate(dates.end);
  if (!start || !end || period === 'date' || period === 'scatter') return dates;
  if (period === 'week') {
    start.setDate(start.getDate() - start.getDay());
    end.setDate(end.getDate() + (6 - end.getDay()));
  } else {
    const months = MONTHS_PER_PERIOD[period];
    const startMonth = Math.floor(start.getMonth() / months) * months;
    const endMonth = Math.floor(end.getMonth() / months) * months;
    start.setMonth(startMonth, 1);
    end.setMonth(endMonth + months, 0);
  }
  return { start: formatSqlDate(start), end: formatSqlDate(end) };
}

export function utilizationQuery(
  scope: LicenseScope,
  row: OrganizationRow,
  period: UtilizationPeriod,
  window: UtilizationWindow,
  workingDays: boolean,
  scatterAverages = false,
): string | null {
  const clock = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;
  if (!validReportDates(window)) return null;
  if (
    (period !== 'scatter' || scatterAverages) &&
    (!clock.test(window.startTime) ||
      !clock.test(window.endTime) ||
      window.startTime.padEnd(8, ':00') >= window.endTime.padEnd(8, ':00'))
  )
    return null;

  const identity = licenseReportIdentity(row, scope);
  const { start, end } = utilizationDates(period, window);
  const times = [window.startTime, window.endTime];
  const holiday = workingDays ? 'n' : 'y';
  let args = times;
  if (period === 'scatter') args = scatterAverages ? [...times, holiday] : [holiday];
  const suffix = period === 'scatter' && scatterAverages ? 'scatter_avg' : period;
  return `call esms_m.r_${scope}_utilization_${suffix}(${[...identity, start, end, ...args].map(sqlString).join(',')});`;
}

export function utilizationHoliday(row: LicenseRecord): boolean {
  const holiday = row['holi_date'] ?? row['holi'];
  return typeof holiday === 'string' && holiday.toUpperCase() === 'Y';
}

export interface UtilizationStatistic {
  value: number;
  percent: number | null;
  count: number;
  total: number;
}

export function utilizationStatistics(
  rows: readonly LicenseRecord[],
  scatterAverage?: LicenseRecord,
) {
  const day = rows.filter((row) => (toNumber(row['qty_dp']) ?? 0) !== 0);
  const work = rows.filter((row) => (toNumber(row['qty_wp']) ?? 0) !== 0);
  const metrics = new Map<UsageOption, UtilizationStatistic>();
  for (const { id, mean } of SUMMARY_SERIES) {
    if (id === 'ISSUED') continue;
    const population = id.startsWith('D') ? day : work;
    const key = (mean ? id.slice(0, -1) : id).toLowerCase();
    const statistic = scatterAverage
      ? scatterStatistic(population, id.toLowerCase(), scatterAverage)
      : utilizationStatistic(population, key, !!mean);
    if (statistic) metrics.set(id, statistic);
  }
  return { day: day.length, work: work.length, metrics };
}

function scatterStatistic(
  population: readonly LicenseRecord[],
  field: string,
  average: LicenseRecord,
): UtilizationStatistic | undefined {
  const value = toNumber(average[`qty_${field}`]);
  if (value === null) return undefined;
  return {
    value,
    percent: toNumber(average[`p_${field}`]),
    count: population.filter((row) => (toNumber(row['qty_u']) ?? 0) >= value).length,
    total: population.length,
  };
}

function utilizationStatistic(
  rows: readonly LicenseRecord[],
  key: string,
  mean: boolean,
): UtilizationStatistic | undefined {
  if (!rows.length) return undefined;
  const points = rows.map((row) => ({
    value: toNumber(row[`qty_${key}`]) ?? 0,
    percent: toNumber(row[`p_${key}`]),
  }));
  const value = mean
    ? Number((points.reduce((total, point) => total + point.value, 0) / points.length).toFixed(1))
    : points.reduce((max, point) => Math.max(max, point.value), -Infinity);
  let count = 0;
  let percentTotal = 0;
  let percentCount = 0;
  let maxPercent: number | null = null;
  for (const point of points) {
    if (point.value >= value) count++;
    if (point.percent === null) continue;
    if (mean && point.percent !== 0) {
      percentTotal += point.percent;
      percentCount++;
    }
    if (!mean && point.value === value) {
      maxPercent = Math.max(maxPercent ?? -Infinity, point.percent);
    }
  }
  const meanPercent = percentCount ? Number((percentTotal / percentCount).toFixed(1)) : null;
  const percent = mean ? meanPercent : maxPercent;
  return { value, percent, count, total: points.length };
}

export function utilizationLabel(
  id: UsageOption,
  statistic: UtilizationStatistic | undefined,
): string {
  if (!statistic) return id;
  const { value, percent, count, total } = statistic;
  const percentage = percent === null ? '–' : `${formatNumber(percent)}%`;
  const frequency = total ? `${((count / total) * 100).toFixed(1)}%` : '–';
  return `${id} ${formatNumber(value)} (${percentage}) [${formatNumber(count)}/${formatNumber(total)} => ${frequency}]`;
}
