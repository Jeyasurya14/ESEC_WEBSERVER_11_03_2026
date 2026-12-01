import { licenseCall, type DetailReport } from '../detail/detail-request';
import { usageColumns } from './usage-columns';

export const usageReport: DetailReport = {
  title: 'Usage',
  chart: false,
  workingDays: true,
  columns: usageColumns,
  query({ row, dates, options }) {
    const args = [row.server, 'All', ...dates];
    if (options.usageView === 'daywise') return licenseCall('organization_usage_1', args);
    if (options.usageView === 'session') return licenseCall('organization_usage_2', args);
    return licenseCall('organization_usage', [...args, options.workingDays ? '' : 'Y']);
  },
};
