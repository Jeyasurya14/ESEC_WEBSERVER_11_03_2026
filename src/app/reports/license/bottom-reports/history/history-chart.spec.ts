import { describe, expect, it } from 'vitest';
import { ChartFixture } from '../../../../../testing/chart-fixture';
import { historyChart, historyDistribution, historyTotals } from './history-chart';

const days = [
  { qty_dp: 0, qty_i: 3 },
  { qty_dp: '2', qty_i: 16 },
  { qty_dp: 2, qty_i: 6 },
  { qty_dp: 5, qty_i: 12 },
  { qty_dp: 8, qty_i: 9 },
];

describe('Company History chart', () => {
  it('orders distinct peaks, cumulates used days and maximum issued, and counts zero separately', () => {
    expect(historyDistribution(days, 50)).toEqual({
      points: [
        { peak: 8, days: 1, issued: 9, percentile: 100 },
        { peak: 5, days: 2, issued: 12, percentile: 75 },
        { peak: 2, days: 4, issued: 16, percentile: 50 },
        { peak: 0, days: 1, issued: 3, percentile: 25 },
      ],
      threshold: 3.5,
      thresholdDays: 2,
      totalDays: 5,
    });
    expect(historyDistribution([{ qty_dp: 5 }], 95)).toMatchObject({
      threshold: 5,
      thresholdDays: 1,
    });
  });

  it('plots Days Used categories, actual peaks, issued and both percentile series', () => {
    const chart = historyChart(days, 50);
    expect(chart.xAxis).toMatchObject({
      categories: ['1', '2', '4', '1'],
      title: { text: 'Days Used' },
    });
    expect(chart.series).toMatchObject([
      { type: 'column', name: 'License Used', data: [8, 5, 2, 0] },
      { type: 'line', name: 'Issued', data: [9, 12, 16, 3] },
      { type: 'line', yAxis: 1, visible: false, data: [100, 75, 50, 25] },
      { name: 'Percentile(50) => 3.5 License(s) used in 2 Day(s)', data: [3.5, 3.5, 3.5, 3.5] },
    ]);
    expect(historyTotals({ total: '1200', p100: 60, pp100: '5.0' })).toEqual({
      total: 1200,
      utilized: 60,
      percentage: 5,
    });
  });

  it('exports the company History data fields, including the percentage of all days', () => {
    const dataRows = [['Original chart header']];
    using exported = new ChartFixture();
    historyChart(days, 50).chart?.events?.exportData?.call(exported.chart, { dataRows });
    expect(dataRows).toEqual([
      ['qty_dp', 'count', 'qty_i', 'percentage', 'percentile', 'percentileAnnotationvalue'],
      ['8', '1', '9', '20.0', '100.0', '3.5'],
      ['5', '2', '12', '40.0', '75.0', '3.5'],
      ['2', '4', '16', '80.0', '50.0', '3.5'],
      ['0', '1', '3', '20.0', '25.0', '3.5'],
    ]);
  });
});
