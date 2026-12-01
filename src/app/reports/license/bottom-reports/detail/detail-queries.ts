import { parseDate } from '../../../../shared/utils/dates';
import type { OrganizationRow } from '../../organization/organization.data';
import type { LicenseRecord } from '../../shared/report-helpers';
import type { LicenseScope } from '../../shared/grouped-reports';
import { DETAIL_REPORTS, type DetailView } from './detail-reports';
import { validDetailParameters, type DetailParameters } from './detail-request';

export type { DetailView, DetailParameters };
export { validDetailParameters };
export { debugSessionQuery } from '../debug-data/debug-data-report';

export function detailQuery(
  view: DetailView,
  row: OrganizationRow,
  options: DetailParameters,
  extra = false,
  scope: LicenseScope = 'organization',
): string | null {
  const report = DETAIL_REPORTS[view];
  if (report.validate !== 'report') {
    if (extra && !report.extraQuery) return null;
    if (!validDetailParameters(options)) return null;
  }

  const identity = [row.server, row.lic];
  const dates: [string, string] = [options.start, options.end];
  return report.query({
    row,
    scope,
    options,
    identity,
    dates,
    selection: [...identity, ...dates],
    holiday: options.workingDays ? 'N' : 'Y',
    extra,
  });
}

export function holidayRow(row: LicenseRecord): boolean {
  return ['holi_date', 'holi', 'li_holi', 'c_holi'].some((field) =>
    ['y', 'yes', 'holiday'].includes(String(row[field] ?? '').toLowerCase()),
  );
}
export function rowDate(row: LicenseRecord): Date | null {
  return parseDate(String(row['date'] ?? row['c_date'] ?? ''));
}
