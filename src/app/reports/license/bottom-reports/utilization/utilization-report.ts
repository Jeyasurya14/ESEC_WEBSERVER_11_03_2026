import type { DetailReport } from '../detail/detail-request';
import { utilizationColumns } from './utilization-columns';
import { utilizationQuery } from './utilization-data';

export const utilizationReport: DetailReport = {
  title: 'Utilization',
  chart: true,
  times: true,
  workingDays: true,
  granularities: ['date', 'week', 'month', 'qtr', 'year', 'scatter'],
  validate: 'report',
  columns: ({ settings, granularity, scope }) => utilizationColumns(granularity, settings, scope),
  query({ row, options, scope, extra }) {
    if (extra && options.granularity !== 'scatter') return null;
    return utilizationQuery(scope, row, options.granularity, options, options.workingDays, extra);
  },
};
