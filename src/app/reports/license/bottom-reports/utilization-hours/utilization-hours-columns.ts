import {
  numberColumn,
  rowNumberColumn,
  textColumn,
  type Column,
} from '../../../../shared/grid/columns';
import type { LicenseRecord } from '../../shared/report-helpers';
import type { DetailGrid } from '../detail/detail-request';
import { usageGroupLabelColumns } from '../usage/usage-columns';

export function utilizationHoursColumns(grid: DetailGrid): Column<LicenseRecord>[] {
  if (!grid.groupField) return utilizationHoursUserColumns(grid.settings);

  return [
    ...usageGroupLabelColumns(grid),
    numberColumn('du', 'Day Usage'),
    numberColumn('dw', 'Day Work'),
    numberColumn('du_q', 'License Hours'),
    numberColumn('dw_q', 'Work License Hours'),
    numberColumn('session', 'Sessions'),
    numberColumn('users', 'Users'),
  ];
}

export function utilizationHoursUserColumns(
  settings: DetailGrid['settings'],
): Column<LicenseRecord>[] {
  return [
    rowNumberColumn<LicenseRecord>(),
    textColumn<LicenseRecord>('user_id', 'User ID'),
    textColumn<LicenseRecord>('user_name', 'User Name'),
    textColumn<LicenseRecord>('wksn', 'Computer'),
    textColumn<LicenseRecord>('divn', settings.divisionLabel, { hide: true }),
    textColumn<LicenseRecord>('dept', settings.departmentLabel, { hide: true }),
    textColumn<LicenseRecord>('g_type', 'Group Type', { hide: true }),
    textColumn<LicenseRecord>('g_name', 'Group Name', { hide: true }),
    numberColumn<LicenseRecord>('du', 'Day Usage'),
    numberColumn<LicenseRecord>('p_du', 'Day Usage %'),
    numberColumn<LicenseRecord>('dw', 'Day Work'),
    numberColumn<LicenseRecord>('p_dw', 'Day Work %'),
    numberColumn<LicenseRecord>('du_q', 'License Hours'),
    numberColumn<LicenseRecord>('dw_q', 'Work License Hours'),
    numberColumn<LicenseRecord>('count_days', 'Days'),
    numberColumn<LicenseRecord>('session', 'Sessions'),
  ];
}
