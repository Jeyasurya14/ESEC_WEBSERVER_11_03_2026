import type { BandLimits } from '../../../../shared/filters/usage-band-filter';
import {
  type Column,
  columnGroup,
  dateColumn,
  rowNumberColumn,
  numberColumn,
  percentColumn,
  textColumn,
  toNumber,
} from '../../../../shared/grid/columns';
import type { LicenseRecord } from '../../shared/report-helpers';

export function monthColumns(limits: BandLimits, configuration = false): Column<LicenseRecord>[] {
  return [
    rowNumberColumn(),
    ...(configuration
      ? [
          textColumn<LicenseRecord>('server', 'Server', { pinned: 'left' }),
          textColumn<LicenseRecord>('lic', 'License', { hide: true }),
          textColumn<LicenseRecord>('lic_name', 'Feature', { pinned: 'left' }),
          numberColumn<LicenseRecord>('l_qty_i', 'Last Issued'),
          dateColumn<LicenseRecord>('expiry', 'Expiry'),
          textColumn<LicenseRecord>('status', 'Status'),
        ]
      : []),
    dateColumn('c_month', 'Month', { width: 80 }),
    numberColumn('qty_i', 'Issued Max'),
    numberColumn('qty_r', 'Reserved Max'),
    numberColumn('qty_db', 'Day Borrow'),
    columnGroup('Day Peak', [numberColumn('qty_dp', 'Qty'), percentColumn('p_dp', '%', limits)]),
    columnGroup('Work Peak', [numberColumn('qty_wp', 'Qty'), percentColumn('p_wp', '%', limits)]),
    columnGroup('License Hours', [
      numberColumn('used_hours', 'Used', {
        valueGetter: ({ data }) => toNumber(data?.['used_hours'] ?? data?.['du']),
      }),
      numberColumn('license_hours', 'Available', {
        valueGetter: ({ data }) => toNumber(data?.['license_hours'] ?? data?.['tlh']),
      }),
      percentColumn('p_used_hours', '%', limits),
    ]),
    numberColumn('di', 'Users'),
    numberColumn('de', 'Denial Count'),
    numberColumn('ad', 'Denial Users'),
    numberColumn('td', 'True Denial'),
    numberColumn('count_days', 'Days'),
  ];
}
