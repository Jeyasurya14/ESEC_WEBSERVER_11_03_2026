import { licenseCall, type DetailReport } from '../detail/detail-request';
import { dateColumns } from './date-columns';

export const dateReport: DetailReport = {
  title: 'Date',
  chart: false,
  columns: ({ settings }) => dateColumns(settings),
  query({ selection }) {
    return licenseCall('organization_date', selection);
  },
};
