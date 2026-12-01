import { licenseCall, type DetailReport } from '../detail/detail-request';
import { hoursColumns } from './hours-columns';

export const hoursReport: DetailReport = {
  title: 'Hours',
  chart: true,
  layout: 'split',
  workingDays: true,
  hours: true,
  granularities: ['date', 'month'],
  columns: ({ granularity, scope }) =>
    hoursColumns(granularity === 'month' ? 'month' : 'date', scope),
  query({ options, selection, holiday }) {
    const monthly = options.granularity === 'month';
    return licenseCall(monthly ? 'organization_usage_month' : 'organization_usage_date', [
      ...selection,
      options.workingHours,
      ...(monthly ? [holiday] : []),
    ]);
  },
};
