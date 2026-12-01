import {
  columnGroup,
  dateColumn,
  numberColumn,
  rowNumberColumn,
  textColumn,
  type Column,
} from '../../../../shared/grid/columns';
import type { LicenseRecord } from '../../shared/report-helpers';
import type { PercentileGrouping } from './configuration-queries';

export function configurationUserColumns(): Column<LicenseRecord>[] {
  return [
    rowNumberColumn(),
    textColumn('server', 'Server'),
    textColumn('lic', 'License'),
    columnGroup('User', [
      textColumn('user_id', 'User ID'),
      textColumn('user_name', 'User Name'),
      textColumn('region', 'Region', { hide: true }),
      textColumn('country', 'Country', { hide: true }),
      textColumn('divn', 'Division', { hide: true }),
      textColumn('dept', 'Department', { hide: true }),
      textColumn('section', 'Section', { hide: true }),
      textColumn('rpt_id', 'Reporting ID', { hide: true }),
      textColumn('city', 'City', { hide: true }),
      textColumn('state', 'State', { hide: true }),
      textColumn('bldg', 'Building', { hide: true }),
    ]),
    dateColumn('c_date', 'Period'),
  ];
}

export function configurationPercentileColumns(
  grouping: PercentileGrouping,
): Column<LicenseRecord>[] {
  return [
    rowNumberColumn(),
    textColumn('lic_name', 'Feature'),
    ...(grouping === 'c' ? [textColumn<LicenseRecord>('server', 'Server')] : []),
    numberColumn('l_qty_i', 'Last Issued'),
    numberColumn('dp', 'Day Peak'),
    numberColumn('nod', 'Days'),
    numberColumn('nod_dp', 'Days at Peak'),
    numberColumn('percentile_dp', 'Percentile'),
    numberColumn('nod_percentile_dp', 'Days at or Above Percentile'),
    ...(grouping === 'c'
      ? [
          dateColumn<LicenseRecord>('expiry', 'Expiry'),
          textColumn<LicenseRecord>('status', 'Status'),
        ]
      : []),
  ];
}
