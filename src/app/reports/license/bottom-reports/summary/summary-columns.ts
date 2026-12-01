import {
  dateColumn,
  numberColumn,
  percentCell,
  rowNumberColumn,
  textColumn,
  type Column,
} from '../../../../shared/grid/columns';
import type { ReportSettings } from '../../../../shared/report-state/report-settings.service';
import type { SummaryIndicator, SummaryRecord } from './license-summary.data';

export function summaryIndicatorColumns(settings: ReportSettings): Column<SummaryIndicator>[] {
  const indicatorColumn = (
    field: Exclude<keyof SummaryIndicator, 'description' | 'percentage'>,
    label: string,
  ) =>
    numberColumn<SummaryIndicator>(field, label, {
      width: 100,
      cellRenderer: (cell: {
        data?: SummaryIndicator;
        value: unknown;
        valueFormatted?: string | null;
      }) =>
        cell.data?.percentage ? percentCell(cell.value, settings) : (cell.valueFormatted ?? ''),
    });

  return [
    textColumn('description', 'Description', { pinned: 'left', width: 205, filter: false }),
    indicatorColumn('ytd', 'YTD'),
    indicatorColumn('07', '7 Days'),
    indicatorColumn('30', '30 Days'),
    indicatorColumn('60', '60 Days'),
    indicatorColumn('90', '90 Days'),
    indicatorColumn('180', '180 Days'),
    indicatorColumn('360', '360 Days'),
  ];
}

export const summaryServerColumns: Column<SummaryRecord>[] = [
  rowNumberColumn<SummaryRecord>(),
  textColumn<SummaryRecord>('server', 'Server', { width: 150 }),
  textColumn<SummaryRecord>('location', 'Location', { width: 150 }),
  textColumn<SummaryRecord>('lic', 'License', { width: 150 }),
  textColumn<SummaryRecord>('lic_name', 'Feature', { width: 150 }),
  numberColumn<SummaryRecord>('qty_i', 'Issued', { width: 90 }),
  dateColumn<SummaryRecord>('start_date', 'Enrolled Date', { width: 140 }),
  dateColumn<SummaryRecord>('last_date', 'Collected Date', { width: 140 }),
];
