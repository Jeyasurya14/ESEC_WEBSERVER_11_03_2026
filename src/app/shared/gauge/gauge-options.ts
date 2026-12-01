import type { Options } from 'highcharts';
import { ALL_BANDS, BandLimits, bandColor, bandOf } from '../filters/usage-band-filter';

const PANE_START_ANGLE = -120;
const PANE_END_ANGLE = 120;
const SCALE_LINE_WIDTH = 2;

/**
 * The scale arc and labels use the report's usage band colors.
 * The numeric readout in `gauge.ts` sits below the needle's full sweep.
 */
export function gaugeChartOptions(percent: number, limits: BandLimits): Options {
  const clampedPercent = Math.min(Math.max(Number.isFinite(percent) ? percent : 0, 0), 100);
  const needleColor = bandColor(bandOf(clampedPercent, limits), limits);
  const lowEnd = Math.min(Math.max(limits.lowBelow || 0, 0), 100);
  const mediumEnd = Math.min(Math.max(limits.highFrom || 0, lowEnd), 100);
  const bandEdges = [0, lowEnd, mediumEnd, 100];

  return {
    chart: {
      type: 'gauge',
      height: 168,
      margin: 0,
      backgroundColor: '#ffffff',
      plotBackgroundColor: '#ffffff',
      spacing: [0, 0, 0, 0],
      animation: false,
    },
    title: { text: undefined },
    credits: { enabled: false },
    exporting: { enabled: false },
    accessibility: { enabled: false },
    tooltip: { enabled: false },
    pane: {
      startAngle: PANE_START_ANGLE,
      endAngle: PANE_END_ANGLE,
      background: { backgroundColor: '#ffffff', borderWidth: 0 },
      center: ['50%', '55%'],
      size: '94%',
    },
    yAxis: {
      min: 0,
      max: 100,
      offset: 0,
      lineWidth: SCALE_LINE_WIDTH,
      lineColor: 'transparent',
      gridLineWidth: 0,
      minorGridLineWidth: 0,
      tickInterval: 20,
      tickColor: '#64748b',
      tickLength: 6,
      tickWidth: 2,
      labels: {
        align: 'center',
        distance: -15,
        style: { fontSize: '10px', fontWeight: '600' },
        formatter() {
          const color = bandColor(bandOf(Number(this.value), limits), limits);
          return `<span style="color: color-mix(in srgb, ${color} 65%, #0f172a)">${this.value}</span>`;
        },
      },
      // Stroke the band edges at the existing scale radius to keep the arc exactly as thin.
      plotBands: ALL_BANDS.map((band, index) => ({
        from: bandEdges[index],
        to: bandEdges[index + 1],
        thickness: 0,
        color: 'transparent',
        borderColor: bandColor(band, limits),
        borderWidth: SCALE_LINE_WIDTH,
        zIndex: 2,
      })).filter(({ from, to }) => from < to),
    },
    series: [
      {
        type: 'gauge',
        name: 'Usage',
        data: [clampedPercent],
        dataLabels: { enabled: false },
        dial: {
          radius: '62%',
          backgroundColor: needleColor,
          baseWidth: 6,
          topWidth: 2,
          baseLength: '25%',
          rearLength: '0%',
        },
        pivot: { backgroundColor: needleColor, radius: 5 },
      },
    ],
  };
}
