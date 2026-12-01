import { licenseCall, type DetailReport } from '../detail/detail-request';
import { borrowColumns } from './borrow-columns';

export const borrowReport: DetailReport = {
  title: 'Borrow',
  chart: false,
  columns: borrowColumns,
  query({ selection }) {
    return licenseCall('organization_users_borrow', selection);
  },
};
