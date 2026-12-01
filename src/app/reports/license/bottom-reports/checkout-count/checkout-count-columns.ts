import {
  dateColumn,
  rowNumberColumn,
  numberColumn,
  type Column,
} from '../../../../shared/grid/columns';
import type { LicenseRecord } from '../../shared/report-helpers';

export function checkoutCountColumns(): Column<LicenseRecord>[] {
  return [
    rowNumberColumn(),
    dateColumn('date', 'Date'),
    numberColumn('qty_i', 'Issued'),
    numberColumn('count', 'Checkout Count'),
  ];
}
