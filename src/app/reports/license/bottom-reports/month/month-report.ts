import { licenseCall, type DetailReport } from '../detail/detail-request';
import { monthColumns } from './month-columns';

export const monthReport: DetailReport = {
  title: 'Month',
  chart: false,
  workingDays: true,
  hours: true,
  columns: ({ settings, configuration }) => monthColumns(settings, configuration),
  query({ options, selection, holiday }) {
    return licenseCall('organization_month', [...selection, options.workingHours, holiday]);
  },
};
