import { describe, expect, it } from 'vitest';
import { literal } from '../../../../core/utils/data';
import { qosAnalysis, qosChart } from './qos-chart';
import { qosCrossing, qosDistribution } from './qos-data';
import { qosFit } from './qos-fit';

const rows = [{ used: 0 }, { used: '2' }, { used: 2 }, { used: 4 }];

describe('Company QOS', () => {
  it('distinguishes Actual quantities from Linear buckets, including the zero denominator', () => {
    const actual = qosDistribution(rows, false);
    const linear = qosDistribution(rows, true);
    expect(actual).toMatchObject({ total: 4, unused: 1 });
    expect(
      actual.points.map(({ quantity, count, percentage }) => [quantity, count, percentage]),
    ).toEqual([
      [2, 3, 75],
      [4, 1, 25],
    ]);
    expect(linear.points.map(({ quantity, percentage }) => [quantity, percentage])).toEqual([
      [1, 75],
      [2, 75],
      [3, 25],
      [4, 25],
    ]);
    expect(qosCrossing(actual.crossings, 50, 10)).toEqual({
      quantity: 3,
      position: 0.5,
      licenses: 30,
    });
    expect(qosCrossing(linear.crossings, 50, 10)).toEqual({
      quantity: 2.5,
      position: 1.5,
      licenses: 25,
    });
    expect(qosCrossing(linear.crossings, 10, 1)).toBeNull();
    expect(qosDistribution([{ used: 0 }], true)).toMatchObject({ total: 1, unused: 1, points: [] });
  });

  it('keeps exact crossings for large reports and converts usage hours into rounded-up quantities', () => {
    const large = qosDistribution([{ used: 2 }, { used: 1_000_000_000 }], true);
    expect(large.points).toHaveLength(5000);
    expect(qosCrossing(large.crossings, 75, 1)?.licenses).toBe(2.5);
    const usage = qosDistribution([{ used: 0 }, { used: 7 }, { used: 15 }], true, 7);
    expect(usage.points.map(({ quantity, percentage }) => [quantity, percentage])).toEqual([
      [1, 66.7],
      [2, 33.3],
      [3, 33.3],
    ]);
  });

  it.each(literal([1, 2, 3, 4]))('fits order %i and handles insufficient levels', (degree) => {
    const points = Array.from({ length: 6 }, (_, index) => ({
      quantity: index + 1,
      count: 0,
      percentage: 100 - (index + 1) ** degree / 10,
    }));
    const fit = qosFit(points, degree);
    for (const point of points) {
      expect(fit.find((item) => item.quantity === point.quantity)?.percentage).toBeCloseTo(
        point.percentage,
        5,
      );
    }
    expect(qosFit(points.slice(0, degree), degree)).toEqual([]);
  });

  it('uses the percentage complement, and plots actual categories with the required-license marker', () => {
    const { points, crossings, total } = qosDistribution(rows, false);
    const analysis = qosAnalysis(points, crossings, [], {
      linear: false,
      percentage: 60,
      reduction: 10,
      showNormal: true,
      showLinear: false,
      polynomial: null,
    });
    expect(analysis.observed?.licenses).toBe(34);
    const chart = qosChart(points, [], total, analysis, {
      linear: false,
      days: false,
      percentage: 60,
      labels: true,
      overlap: false,
    });
    expect(chart.xAxis).toMatchObject({ categories: ['2', '4'] });
    expect(chart.series).toMatchObject([
      { name: 'Percentage', type: 'column' },
      { name: 'Data Points', yAxis: 1 },
      {
        name: 'Percentage (60)',
        data: [
          [0.7, 0],
          [0.7, 4],
        ],
      },
    ]);
  });
});
