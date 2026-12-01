import { licenseCall, type DetailReport } from '../detail/detail-request';
import { validPeriod } from '../../shared/report-helpers';
import { licenseReportIdentity } from '../../shared/grouped-reports';

export const heatmapReport: DetailReport = {
  title: 'Heatmap',
  chart: true,
  workingDays: true,
  validate: 'report',
  query({ row, scope, dates, extra }) {
    if (extra || !validPeriod(...dates)) return null;
    return licenseCall(`${scope}_utilization_hour`, [
      ...licenseReportIdentity(row, scope),
      ...dates,
    ]);
  },
};
