import { licenseCall, type DetailReport } from '../detail/detail-request';
import { denialColumns } from './denial-columns';

export const denialReport: DetailReport = {
  title: 'Denial',
  chart: false,
  columns: denialColumns,
  query({ selection }) {
    return licenseCall('organization_users_denial_users', selection);
  },
};
