import { licenseCall, type DetailReport } from '../detail/detail-request';
import { validPeriod } from '../../shared/report-helpers';

export const historyReport: DetailReport = {
  title: 'History',
  chart: true,
  workingDays: true,
  validate: 'report',
  query({ identity, dates, options, scope, extra }) {
    if (scope !== 'organization' || !validPeriod(...dates)) return null;
    const holiday = options.workingDays ? '' : 'Y';
    if (extra) return licenseCall('organization_history_1', [...identity, ...dates, holiday]);
    const { reduction } = options;
    return Number.isSafeInteger(reduction) && reduction >= 1
      ? licenseCall('organization_history', [...identity, ...dates, holiday, reduction])
      : null;
  },
};
