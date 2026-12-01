import { licenseCall, type DetailReport } from '../detail/detail-request';
import { validDetailParameters, type DetailParameters } from '../detail/detail-request';
import type { LicenseRecord } from '../../shared/report-helpers';
import { debugDataColumns } from './debug-data-columns';

export const debugDataReport: DetailReport = {
  title: 'Debug Data',
  chart: false,
  columns: ({ settings }) => debugDataColumns(settings),
  query({ selection }) {
    return licenseCall('organization_debug_data', selection);
  },
};

export function debugSessionQuery(
  row: LicenseRecord,
  reportOptions: DetailParameters,
): string | null {
  return validDetailParameters(reportOptions) && row['server'] && row['lic']
    ? licenseCall('license_debug_data_1', [
        String(row['server']),
        String(row['lic']),
        reportOptions.start,
        reportOptions.end,
      ])
    : null;
}
