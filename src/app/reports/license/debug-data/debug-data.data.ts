import { sqlString } from '../../../core/api/api.service';
import {
  columnGroup,
  dateColumn,
  linkColumn,
  rowNumberColumn,
  textColumn,
  type Column,
} from '../../../shared/grid/columns';
import { validReportDates, type ReportDates } from '../../../shared/report-state/report-controls';
import type { LicenseRecord } from '../shared/report-helpers';

export interface DebugDataRow {
  sw_name: string;
  server: string;
  location: string;
  lic: string;
}

/** Takes no arguments - the company app shows a default date range in its title, but never sends it. */
export function debugDataCall(): string {
  return 'call esms_m.r_license_debug_data();';
}

export function debugDataColumns(select?: (row: DebugDataRow) => void): Column<DebugDataRow>[] {
  return [
    rowNumberColumn(),
    textColumn('sw_name', 'Software', { width: 150 }),
    textColumn('server', 'Server', { width: 180 }),
    textColumn('location', 'Location', { width: 120, hide: true }),
    select
      ? linkColumn('lic', 'License', select, { width: 200 })
      : textColumn('lic', 'License', { width: 200 }),
  ];
}

export function debugRecordsCall(row: DebugDataRow, dates: ReportDates): string | null {
  if (!row.server?.trim() || !row.lic?.trim() || !validReportDates(dates)) return null;
  const args = [row.server, row.lic, dates.start, dates.end].map(sqlString);
  return `call esms_m.r_license_debug_data_1(${args.join(',')});`;
}

export const debugRecordColumns: Column<LicenseRecord>[] = [
  rowNumberColumn(),
  textColumn('type', 'Type', { width: 100 }),
  columnGroup('User', [
    textColumn('user_id', 'User ID', { width: 100 }),
    textColumn('user_name', 'User Name', { width: 130 }),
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
  columnGroup('Group', [
    textColumn('g_type', 'Type', { hide: true }),
    textColumn('g_name', 'Name', { hide: true }),
  ]),
  textColumn('wksn', 'Computer', { width: 150 }),
  columnGroup('Access', [
    dateColumn('c_date', 'Date', { width: 100 }),
    textColumn('c_time', 'Time', { width: 100 }),
  ]),
  textColumn('code1', 'Code 1', { width: 150 }),
  textColumn('code2', 'Code 2', { width: 150 }),
  textColumn('info', 'Info', { width: 300 }),
];
