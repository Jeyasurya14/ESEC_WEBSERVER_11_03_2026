import type { BandLimits } from '../../../../shared/filters/usage-band-filter';
import {
  type Column,
  columnGroup,
  dateColumn,
  rowNumberColumn,
  numberColumn,
  percentColumn,
  textColumn,
} from '../../../../shared/grid/columns';
import type { LicenseRecord } from '../../shared/report-helpers';

export function dateColumns(limits: BandLimits): Column<LicenseRecord>[] {
  return [
    rowNumberColumn(),
    dateColumn('date', 'Date'),
    textColumn('li_holi', 'Holiday'),
    numberColumn('qty_i', 'Issued'),
    numberColumn('qty_r', 'Reserved'),
    numberColumn('qty_db', 'Day Borrow'),
    columnGroup('Day Peak', [numberColumn('qty_dp', 'Qty'), percentColumn('p_dp', '%', limits)]),
    columnGroup('Day Avg', [numberColumn('qty_da', 'Qty'), percentColumn('p_da', '%', limits)]),
    columnGroup('Work Peak', [numberColumn('qty_wp', 'Qty'), percentColumn('p_wp', '%', limits)]),
    columnGroup('Work Avg', [numberColumn('qty_wa', 'Qty'), percentColumn('p_wa', '%', limits)]),
    columnGroup('License Hours', [
      numberColumn('tot_du_q', 'Used'),
      numberColumn('tlh_24', 'Available'),
      percentColumn('p_tot_du_q', '%', limits),
    ]),
    numberColumn('di', 'Users'),
    numberColumn('ndivn', 'Divisions'),
    numberColumn('ndept', 'Departments'),
    numberColumn('de', 'Denial Count'),
    numberColumn('ad', 'Denial Users'),
    numberColumn('td', 'True Denial'),
  ];
}
