import {
  columnGroup,
  dateColumn,
  numberColumn,
  percentColumn,
  rowNumberColumn,
  textColumn,
  type Column,
} from '../../../../shared/grid/columns';
import type { ReportSettings } from '../../../../shared/report-state/report-settings.service';
import type { LicenseRecord } from '../../shared/report-helpers';

export function groupDepartmentColumns(settings: ReportSettings): Column<LicenseRecord>[] {
  return [
    rowNumberColumn(),
    textColumn('sw', 'Software', { pinned: 'left' }),
    textColumn('server', 'Server', { pinned: 'left' }),
    textColumn('location', 'Location', { hide: true }),
    textColumn('lic', 'License', { hide: true }),
    textColumn('lic_name', 'Feature', { pinned: 'left' }),
    textColumn('divn', settings.divisionLabel),
    textColumn('dept', settings.departmentLabel),
    numberColumn('l_qty_i', 'Last Issued'),
    numberColumn('max_qty_i', 'Max Issued', { hide: true }),
    numberColumn('qty_db', 'Borrow'),
    columnGroup('Day Peak', [numberColumn('qty_dp', 'Qty'), percentColumn('p_dp', '%', settings)]),
    columnGroup('Day Avg', [numberColumn('qty_da', 'Qty'), percentColumn('p_da', '%', settings)]),
    columnGroup('Day Peak Mean', [
      numberColumn('qty_dpm', 'Qty'),
      percentColumn('p_dpm', '%', settings),
    ]),
    columnGroup('Day Avg Mean', [
      numberColumn('qty_dam', 'Qty'),
      percentColumn('p_dam', '%', settings),
    ]),
    columnGroup('Work Peak', [numberColumn('qty_wp', 'Qty'), percentColumn('p_wp', '%', settings)]),
    columnGroup('Work Avg', [numberColumn('qty_wa', 'Qty'), percentColumn('p_wa', '%', settings)]),
    columnGroup('Work Peak Mean', [
      numberColumn('qty_wpm', 'Qty'),
      percentColumn('p_wpm', '%', settings),
    ]),
    columnGroup('Work Avg Mean', [
      numberColumn('qty_wam', 'Qty'),
      percentColumn('p_wam', '%', settings),
    ]),
    numberColumn('tot_du_q', 'License Hours Used'),
    numberColumn('di', 'Users'),
    numberColumn('de', 'Denial Count', { hide: true }),
    numberColumn('ad', 'Denial Users', { hide: true }),
    numberColumn('td', 'True Denial'),
    numberColumn('w_days', 'Usage Days'),
    numberColumn('days', 'License Days', { hide: true }),
    dateColumn('expiry', 'Expiry'),
    dateColumn('start_date', 'Enrolled Date', { hide: true }),
    dateColumn('last_date', 'Collected Date'),
    textColumn('status', 'Status'),
  ];
}
