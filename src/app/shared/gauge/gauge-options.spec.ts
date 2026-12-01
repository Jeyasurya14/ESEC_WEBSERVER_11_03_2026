import { describe, expect, it } from 'vitest';
import { BandLimits } from '../filters/usage-band-filter';
import { gaugeChartOptions } from './gauge-options';

const LIMITS: BandLimits = { lowBelow: 60, highFrom: 80 };

function series(options: ReturnType<typeof gaugeChartOptions>) {
  const [first] = options.series ?? [];
  if (!first || !('type' in first) || first.type !== 'gauge')
    throw new Error('Expected gauge series');
  return first;
}

describe('gaugeChartOptions', () => {
  it('plots the given percentage as the gauge value', () => {
    expect(series(gaugeChartOptions(42, LIMITS)).data).toEqual([42]);
  });

  it('clamps out-of-range percentages into the 0-100 dial', () => {
    expect(series(gaugeChartOptions(-5, LIMITS)).data).toEqual([0]);
    expect(series(gaugeChartOptions(150, LIMITS)).data).toEqual([100]);
  });

  it('uses a safe zero value for missing or non-finite usage', () => {
    for (const value of [NaN, Infinity, -Infinity])
      expect(series(gaugeChartOptions(value, LIMITS)).data).toEqual([0]);
  });
});
