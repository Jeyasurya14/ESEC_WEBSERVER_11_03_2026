import {
  columnGroup,
  dateColumn,
  rowNumberColumn,
  textColumn,
  type Column,
} from '../../../../shared/grid/columns';
import type { ReportSettings } from '../../../../shared/report-state/report-settings.service';
import type { LicenseRecord } from '../../shared/report-helpers';

export function debugDataColumns(settings: ReportSettings): Column<LicenseRecord>[] {
  return [
    rowNumberColumn(),
    textColumn('type', 'Type', { width: 100 }),
    columnGroup('User', [
      textColumn('user_id', 'User ID', { width: 100 }),
      textColumn('user_name', 'User Name', { width: 130 }),
      textColumn('region', 'Region', { hide: true }),
      textColumn('country', 'Country', { hide: true }),
      textColumn('divn', settings.divisionLabel, { hide: true }),
      textColumn('dept', settings.departmentLabel, { hide: true }),
      textColumn('section', 'Section', { hide: true }),
      textColumn('rpt_id', 'Reporting Id', { hide: true }),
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
    textColumn('info', 'Info', { width: 490 }),
  ];
}
