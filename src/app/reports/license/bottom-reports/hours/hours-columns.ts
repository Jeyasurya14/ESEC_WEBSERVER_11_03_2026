import {
  type Column,
  dateColumn,
  numberColumn,
  rowNumberColumn,
  textColumn,
} from '../../../../shared/grid/columns';
import type { LicenseRecord } from '../../shared/report-helpers';
import type { LicenseScope } from '../../shared/grouped-reports';

export function hoursColumns(
  granularity: 'month' | 'date',
  scope: LicenseScope,
): Column<LicenseRecord>[] {
  const leadColumn: Column<LicenseRecord>[] =
    granularity === 'date'
      ? [dateColumn<LicenseRecord>('date', 'Date'), textColumn<LicenseRecord>('li_holi', 'Holiday')]
      : [dateColumn<LicenseRecord>('month', 'Month')];

  return [
    rowNumberColumn(),
    ...leadColumn,
    numberColumn('qty_i', 'Issued'),
    numberColumn('qty_r', 'Reserved', { hide: scope !== 'group' }),
    numberColumn('license_hours', 'License Hours'),
    numberColumn('di', 'Users'),
    numberColumn('used_hours', 'Used Hours'),
    numberColumn('work_hours', 'Work Hours'),
    numberColumn('license_hours_used', 'License Hours Used'),
    numberColumn('license_hours_work', 'License Hours Work'),
  ];
}
