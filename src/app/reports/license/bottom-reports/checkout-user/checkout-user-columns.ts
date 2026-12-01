import {
  type Column,
  columnGroup,
  dateColumn,
  numberColumn,
  rowNumberColumn,
  textColumn,
} from '../../../../shared/grid/columns';
import type { LicenseRecord } from '../../shared/report-helpers';
import { licenseHoursColumn } from '../detail/session-columns';

export function checkoutUserColumns(): Column<LicenseRecord>[] {
  return [
    rowNumberColumn(),
    textColumn('user_id', 'User ID'),
    textColumn('user_name', 'User Name', { hide: true }),
    textColumn('wksn', 'Computer'),
    textColumn('g_type', 'Group Type', {
      hide: true,
      valueGetter: ({ data }) => data?.['g_type'] ?? data?.['grouptype'],
    }),
    textColumn('g_name', 'Group Name', {
      hide: true,
      valueGetter: ({ data }) => data?.['g_name'] ?? data?.['groupname'],
    }),
    textColumn('sw', 'Software', { hide: true }),
    textColumn('server', 'Server', { hide: true }),
    textColumn('lic', 'License', { hide: true }),
    textColumn('lic_name', 'Feature', { hide: true }),
    textColumn('site', 'Site', { hide: true }),
    textColumn('location', 'Location', { hide: true }),
    textColumn('divn', 'Division', { hide: true }),
    textColumn('dept', 'Department', { hide: true }),
    columnGroup('Start', [dateColumn('s_date', 'Date'), textColumn('s_time', 'Time')]),
    columnGroup('Last Updated', [dateColumn('u_date', 'Date'), textColumn('u_time', 'Time')]),
    numberColumn('du', 'Hours Used'),
    licenseHoursColumn('License Hours'),
    numberColumn('qty_u', 'Used'),
    numberColumn('qty_b', 'Borrow'),
  ];
}
