import { licenseCall, type DetailReport } from '../detail/detail-request';
import { checkoutUserColumns } from './checkout-user-columns';

export const checkoutUserReport: DetailReport = {
  title: 'Checkout User',
  chart: false,
  times: true,
  columns: checkoutUserColumns,
  query({ selection, options }) {
    return options.checkoutView === 'time'
      ? licenseCall('organization_users_checkout_list_date_time', [
          ...selection,
          options.startTime,
          options.endTime,
        ])
      : licenseCall('organization_users_checkout_list_date', selection);
  },
};
