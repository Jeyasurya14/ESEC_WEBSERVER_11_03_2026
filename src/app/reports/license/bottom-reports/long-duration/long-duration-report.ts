import { licenseCall, type DetailReport } from '../detail/detail-request';
import { longDurationColumns } from './long-duration-columns';

export const longDurationReport: DetailReport = {
  title: 'Long Duration',
  chart: false,
  hours: true,
  columns: longDurationColumns,
  query({ selection, options }) {
    return licenseCall('organization_users_checkout_list_duration', [
      ...selection,
      options.workingHours,
    ]);
  },
};
