import {
  type Column,
  columnGroup,
  dateColumn,
  numberColumn,
  percentColumn,
  rowNumberColumn,
  textColumn,
} from '../../../../shared/grid/columns';
import type { LicenseRecord } from '../../shared/report-helpers';
import type { ReportSettings } from '../../../../shared/report-state/report-settings.service';
import type { LicenseScope } from '../../shared/grouped-reports';
import type { UtilizationPeriod } from './utilization-data';

const PERIOD_HEADERS = {
  date: 'Date',
  week: 'Week',
  month: 'Month',
  qtr: 'Quarter',
  year: 'Year',
};

export function utilizationColumns(
  period: UtilizationPeriod,
  settings: ReportSettings,
  scope: LicenseScope,
): Column<LicenseRecord>[] {
  if (period === 'scatter') return [];
  const date = period === 'date';
  const usage = (label: string, field: string) =>
    columnGroup<LicenseRecord>(label, [
      numberColumn(`qty_${field}`, 'Qty', { width: 90 }),
      percentColumn(`p_${field}`, '%', settings, { width: 65 }),
    ]);

  return [
    rowNumberColumn(),
    period === 'qtr' || period === 'year'
      ? textColumn('date', PERIOD_HEADERS[period], { width: 105 })
      : dateColumn('date', PERIOD_HEADERS[period], { width: 125 }),
    ...(date
      ? [
          textColumn<LicenseRecord>('holi_date', 'Holiday', {
            width: 90,
            cellStyle: ({ value }) =>
              String(value).toUpperCase() === 'Y' ? { color: '#dc2626' } : null,
          }),
        ]
      : []),
    numberColumn('qty_i', 'Max Issued', { width: 110 }),
    ...(scope === 'organization' || scope === 'group'
      ? [numberColumn<LicenseRecord>('qty_r', 'Reserved', { width: 90 })]
      : []),
    numberColumn('qty_db', 'Borrow', { width: 85 }),
    usage('Day Peak', 'dp'),
    usage('Day Avg', 'da'),
    ...(date ? [] : [usage('Day Peak Mean', 'dpm'), usage('Day Avg Mean', 'dam')]),
    usage('Work Peak', 'wp'),
    usage('Work Avg', 'wa'),
    ...(date ? [] : [usage('Work Peak Mean', 'wpm'), usage('Work Avg Mean', 'wam')]),
    columnGroup('Distinct User', [
      numberColumn('c_user', 'User', { width: 90 }),
      percentColumn('p_c_user', '%', settings, { width: 65 }),
    ]),
    ...(date && scope === 'organization'
      ? [numberColumn<LicenseRecord>('p100', '%100', { width: 90 })]
      : []),
  ];
}
