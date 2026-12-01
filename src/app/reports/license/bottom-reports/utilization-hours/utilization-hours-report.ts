import { licenseCall, type DetailReport } from '../detail/detail-request';
import { utilizationHoursColumns } from './utilization-hours-columns';

export const utilizationHoursReport: DetailReport = {
  title: 'Utilization and Hours',
  chart: true,
  layout: 'split',
  workingDays: true,
  hours: true,
  granularities: ['date', 'month'],
  extraQuery: true,
  columns: utilizationHoursColumns,
  query({ selection, options, holiday, extra }) {
    if (!extra)
      return licenseCall('organization_usage_utilization_date_2', [...selection, holiday]);
    let period = 'date_1';
    if (options.granularity === 'month') period = options.newCalculation ? 'month_2' : 'month_1';
    return licenseCall(`organization_usage_utilization_${period}`, [
      ...selection,
      options.businessHours ? 'W' : '',
      holiday,
    ]);
  },
};
