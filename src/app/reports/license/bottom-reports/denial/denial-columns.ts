import {
  type Column,
  columnGroup,
  dateColumn,
  numberColumn,
  rowNumberColumn,
  textColumn,
  toNumber,
} from '../../../../shared/grid/columns';
import type { LicenseRecord } from '../../shared/report-helpers';

export function denialColumns(): Column<LicenseRecord>[] {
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
    numberColumn('true_de', 'True Denial', {
      valueGetter: ({ data }) => toNumber(data?.['true_de'] ?? data?.['de']),
    }),
    columnGroup('Denial Code', [
      textColumn('denial_major_code', 'Major'),
      textColumn('denial_full_code', 'Full'),
    ]),
    textColumn('data', 'Reason', { width: 550 }),
  ];
}
