import { licenseCall, type DetailReport } from '../detail/detail-request';
import { checkoutCountColumns } from './checkout-count-columns';

export const checkoutCountReport: DetailReport = {
  title: 'Checkout Count',
  chart: true,
  times: true,
  workingDays: true,
  columns: checkoutCountColumns,
  query({ selection, options }) {
    return licenseCall('organization_users_checkout_date', [
      ...selection,
      options.startTime,
      options.endTime,
    ]);
  },
};
