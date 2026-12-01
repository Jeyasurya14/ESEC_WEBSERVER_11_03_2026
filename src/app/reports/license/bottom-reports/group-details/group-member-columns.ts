import {
  dateColumn,
  numberColumn,
  rowNumberColumn,
  textColumn,
  type Column,
} from '../../../../shared/grid/columns';
import type { ReportSettings } from '../../../../shared/report-state/report-settings.service';
import type { LicenseRecord } from '../../shared/report-helpers';

export function groupMemberUsageColumns(settings: ReportSettings): Column<LicenseRecord>[] {
  return [
    rowNumberColumn(),
    dateColumn('date', 'Date'),
    textColumn('g_member', 'Member'),
    textColumn('user_id', 'User ID'),
    textColumn('user_name', 'User Name', { hide: true }),
    textColumn('region', 'Region', { hide: true }),
    textColumn('country', 'Country', { hide: true }),
    textColumn('divn', settings.divisionLabel, { hide: true }),
    textColumn('dept', settings.departmentLabel, { hide: true }),
    textColumn('section', 'Section', { hide: true }),
    textColumn('rpt_id', 'Reporting ID', { hide: true }),
    textColumn('city', 'City', { hide: true }),
    textColumn('state', 'State', { hide: true }),
    textColumn('bldg', 'Building', { hide: true }),
    textColumn('wksn', 'Computer'),
    numberColumn('qty_b', 'Borrow'),
    numberColumn('du', 'Day Usage'),
    numberColumn('p_du', 'Day Usage %'),
  ];
}
