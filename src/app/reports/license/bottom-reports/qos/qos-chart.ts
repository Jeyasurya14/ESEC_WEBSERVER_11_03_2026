import type { Options, SeriesLineOptions, SeriesOptionsType } from 'highcharts';
import { formatNumber } from '../../../../shared/grid/columns';
import { qosCrossing, type QosCrossing, type QosPoint } from './qos-data';
import { qosFit } from './qos-fit';

export type QosOrder = 2 | 3 | 4;

export function qosAnalysis(
  points: readonly QosPoint[],
  crossings: readonly QosPoint[],
  usage: readonly QosPoint[],
  options: {
    linear: boolean;
    percentage: number;
    reduction: number;
    showNormal: boolean;
    showLinear: boolean;
    polynomial: QosOrder | null;
  },
) {
  const target = Number((100 - options.percentage).toFixed(1));
  const resultFor = (curve: readonly QosPoint[]) => qosCrossing(curve, target, options.reduction);
  const observed = resultFor(crossings);
  const fits = [];
  if (options.linear && options.showLinear)
    fits.push({ name: 'Linear Regression', color: '#d97706', points: qosFit(points, 1) });
  if (options.linear && options.polynomial)
    fits.push({
      name: `Polynomial Regression (Order ${options.polynomial})`,
      color: '#177245',
      points: qosFit(points, options.polynomial),
    });
  return {
    observed,
    showObserved: !options.linear || options.showNormal,
    usage: resultFor(usage),
    fits: fits.map((fit) => ({ ...fit, crossing: resultFor(fit.points) })),
  };
}

export function qosChart(
  points: readonly QosPoint[],
  usage: readonly QosPoint[],
  total: number,
  analysis: ReturnType<typeof qosAnalysis>,
  options: {
    linear: boolean;
    days: boolean;
    percentage: number;
    labels: boolean;
    overlap: boolean;
  },
): Options {
  const countLabel = options.days ? 'Days Used' : 'Data Points';
  const xFor = (point: QosPoint, index: number) => (options.linear ? point.quantity : index);
  const series: SeriesOptionsType[] = [
    {
      id: 'qos-percentage',
      name: 'Percentage',
      type: 'column',
      pointRange: 1,
      color: '#46c2cb',
      visible: !options.linear,
      data: points.map((point, index) => [xFor(point, index), point.percentage]),
      tooltip: { valueSuffix: '%' },
    },
    {
      id: 'qos-count',
      name: countLabel,
      type: 'line',
      yAxis: 1,
      visible: false,
      color: '#ff6700',
      data: points.map((point, index) => [xFor(point, index), point.count]),
      events: {
        show() {
          this.yAxis.update({ labels: { enabled: true }, title: { text: countLabel } });
        },
        hide() {
          this.yAxis.update({ labels: { enabled: false }, title: { text: '' } });
        },
      },
    },
  ];
  const marker = (
    id: string,
    name: string,
    color: string,
    result: QosCrossing,
  ): SeriesLineOptions => {
    const x = options.linear ? result.quantity : result.position;
    return {
      id,
      type: 'line',
      name: `${name} (${options.percentage})`,
      yAxis: 1,
      color,
      marker: { enabled: false },
      tooltip: {
        pointFormat: `<b>License Required: ${formatNumber(result.licenses)}</b>`,
      },
      dataLabels: {
        formatter() {
          return this.y === 0 ? undefined : formatNumber(result.licenses);
        },
      },
      data: [
        [x, 0],
        [x, total],
      ],
    };
  };
  if (analysis.showObserved && analysis.observed)
    series.push(marker('qos-normal', 'Percentage', '#1414e1', analysis.observed));
  if (options.linear && usage.length) {
    series.push({
      id: 'qos-usage',
      name: 'Usage Percentage',
      type: 'line',
      color: '#c508c5',
      data: usage.map((point) => [point.quantity, point.percentage]),
      tooltip: { valueSuffix: '%' },
    });
    if (analysis.usage)
      series.push(marker('qos-usage-target', 'Usage Percentage', '#c508c5', analysis.usage));
  }
  for (const fit of analysis.fits) {
    if (!fit.points.length) continue;
    series.push({
      id: fit.name,
      name: fit.name,
      type: 'line',
      color: fit.color,
      dashStyle: 'ShortDash',
      data: fit.points.map((point) => [point.quantity, point.percentage]),
      tooltip: { valueSuffix: '%' },
    });
    if (fit.crossing) series.push(marker(`${fit.name}-target`, fit.name, fit.color, fit.crossing));
  }
  return {
    chart: {
      animation: false,
      zooming: { type: 'x' },
      panning: { enabled: true, type: 'x' },
      panKey: 'shift',
    },
    xAxis: {
      title: { text: 'License Used' },
      type: options.linear ? 'linear' : 'category',
      categories: options.linear ? [] : points.map((point) => String(point.quantity)),
      crosshair: true,
    },
    yAxis: [
      { title: { text: 'Percentage' }, min: 0, labels: { format: '{value}%' } },
      {
        title: { text: undefined },
        labels: { enabled: false },
        min: 0,
        max: total > 0 ? total * 1.1 : undefined,
        opposite: true,
        gridLineWidth: 0,
      },
    ],
    legend: { enabled: true },
    tooltip: { shared: false },
    plotOptions: {
      series: {
        dataLabels: {
          enabled: options.labels,
          allowOverlap: options.overlap,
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
