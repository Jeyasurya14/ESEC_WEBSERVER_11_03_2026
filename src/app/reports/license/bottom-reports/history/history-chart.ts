import type { Options } from 'highcharts';
import { formatNumber, toNumber } from '../../../../shared/grid/columns';
import { percentile } from '../../../../shared/utils/percentile';
import type { LicenseRecord } from '../../shared/report-helpers';

/** Company History counts days at or above each distinct peak, and unused days separately. */
export function historyDistribution(rows: readonly LicenseRecord[], rank: number) {
  const byPeak = new Map<number, { days: number; issued: number }>();
  for (const row of rows) {
    const peak = toNumber(row['qty_dp']);
    if (peak === null || peak < 0) continue;
    const issued = toNumber(row['qty_i']) ?? 0;
    const level = byPeak.get(peak);
    if (level) {
      level.days++;
      level.issued = Math.max(level.issued, issued);
    } else byPeak.set(peak, { days: 1, issued });
  }

  const levels = [...byPeak.entries()].sort(([first], [second]) => second - first);
  const threshold = Number(percentile([...byPeak.keys()], rank).toFixed(1));
  let cumulativeDays = 0;
  let maxIssued = 0;
  let thresholdDays = 0;
  const points = levels.map(([peak, level], index) => {
    cumulativeDays += level.days;
    maxIssued = Math.max(maxIssued, level.issued);
    if (peak >= threshold) thresholdDays += level.days;
    return {
      peak,
      days: peak === 0 ? level.days : cumulativeDays,
      issued: peak === 0 ? level.issued : maxIssued,
      percentile: Number((((levels.length - index) / levels.length) * 100).toFixed(1)),
    };
  });
  return { points, threshold, thresholdDays, totalDays: cumulativeDays };
}

export function historyTotals(row: LicenseRecord | undefined) {
  return {
    total: toNumber(row?.['total']) ?? 0,
    utilized: toNumber(row?.['p100']) ?? 0,
    percentage: toNumber(row?.['pp100']) ?? 0,
  };
}

export function historyChart(rows: readonly LicenseRecord[], rank: number): Options {
  const { points, threshold, thresholdDays, totalDays } = historyDistribution(rows, rank);
  const maxIssued = points.reduce((max, point) => Math.max(max, point.issued), 0);
  const maxPeak = points[0]?.peak ?? 0;
  return {
    chart: {
      zooming: { type: 'x' },
      panning: { enabled: true, type: 'x' },
      panKey: 'shift',
      events: {
        exportData(event) {
          event.dataRows.length = 0;
          event.dataRows.push([
            'qty_dp',
            'count',
            'qty_i',
            'percentage',
            'percentile',
            'percentileAnnotationvalue',
          ]);
          for (const point of points)
            event.dataRows.push([
              String(point.peak),
              String(point.days),
              String(point.issued),
              ((point.days / totalDays) * 100).toFixed(1),
              point.percentile.toFixed(1),
              String(threshold),
            ]);
        },
      },
    },
    legend: { enabled: true },
    xAxis: {
      title: { text: 'Days Used' },
      categories: points.map((point) => String(point.days)),
      crosshair: true,
    },
    yAxis: [
      {
        title: { text: 'License Used' },
        min: 0,
        max: Math.max(maxIssued, maxPeak) * 1.1 || undefined,
        endOnTick: false,
      },
      {
        title: { text: 'Percentile' },
        min: 0,
        max: 110,
        endOnTick: false,
        opposite: true,
        visible: false,
      },
    ],
    tooltip: { shared: false, headerFormat: '<b>{point.key} day(s)</b><br/>' },
    plotOptions: {
      series: {
        marker: { enabled: true, radius: 3 },
        dataLabels: {
          style: { textOutline: 'none' },
          formatter() {
            return this.y !== this.series.data[this.index - 1]?.y
              ? formatNumber(this.y)
              : undefined;
          },
        },
      },
    },
    series: [
      {
        id: 'used',
        name: 'License Used',
        type: 'column',
        color: '#46c2cb',
        data: points.map((point) => point.peak),
      },
      {
        id: 'issued',
        name: 'Issued',
        type: 'line',
        color: '#8e44ad',
        data: points.map((point) => point.issued),
      },
      {
        id: 'rank',
        name: 'Percentile (Based on Days)',
        type: 'line',
        color: '#ff4500',
        yAxis: 1,
        visible: false,
        data: points.map((point) => point.percentile),
        events: {
          show() {
            this.yAxis.update({ visible: true });
          },
          hide() {
            this.yAxis.update({ visible: false });
          },
        },
      },
      {
        id: 'threshold',
        name: `Percentile(${rank}) => ${formatNumber(threshold)} License(s) used in ${formatNumber(thresholdDays)} Day(s)`,
        type: 'line',
        color: '#1414e1',
        marker: { enabled: false },
        data: points.map(() => threshold),
      },
    ],
  };
}
