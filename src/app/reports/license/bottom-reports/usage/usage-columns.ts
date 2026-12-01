import {
  columnGroup,
  dateColumn,
  linkColumn,
  numberColumn,
  rowNumberColumn,
  textColumn,
  type Column,
} from '../../../../shared/grid/columns';
import type { LicenseRecord } from '../../shared/report-helpers';
import type { DetailGrid } from '../detail/detail-request';
import { USAGE_MATRIX_HOURS_PREFIX } from './usage-analysis';

export function usageColumns(grid: DetailGrid): Column<LicenseRecord>[] {
  if (grid.usageView === 'matrix') return usageMatrixColumns(grid);
  if (grid.groupField) return groupedUsageColumns(grid);
  return usageUserColumns(grid);
}

export function usageUserColumns({
  settings,
  usageView,
  selectRow,
}: Pick<DetailGrid, 'settings' | 'usageView' | 'selectRow'>): Column<LicenseRecord>[] {
  return [
    rowNumberColumn(),
    selectRow ? linkColumn('user_id', 'User ID', selectRow) : textColumn('user_id', 'User ID'),
    textColumn('user_name', 'User Name'),
    textColumn('wksn', 'Computer'),
    textColumn('site', 'Site', { hide: true }),
    textColumn('sw', 'Software', { hide: true }),
    textColumn('server', 'Server', { hide: true }),
    textColumn('location', 'Location', { hide: true }),
    textColumn('lic', 'License', { hide: true }),
    textColumn('lic_name', 'Feature', { hide: true }),
    textColumn('asset_info', 'Asset Info', { hide: true }),
    textColumn('ver', 'Version', { hide: true }),
    textColumn('lic_type', 'License Type', { hide: true }),
    columnGroup('User Details', [
      textColumn('region', 'Region', { hide: true }),
      textColumn('country', 'Country', { hide: true }),
      textColumn('divn', settings.divisionLabel, { hide: true }),
      textColumn('dept', settings.departmentLabel, { hide: true }),
      textColumn('section', 'Section', { hide: true }),
      textColumn('rpt_id', 'Reporting ID', { hide: true }),
      textColumn('city', 'City', { hide: true }),
      textColumn('state', 'State', { hide: true }),
      textColumn('bldg', 'Building', { hide: true }),
      textColumn('clus', 'Cluster', { hide: true }),
      textColumn('g_type', 'Group Type', {
        hide: true,
        valueGetter: ({ data }) => data?.['g_type'] ?? data?.['grouptype'],
      }),
      textColumn('g_name', 'Group Name', {
        hide: true,
        valueGetter: ({ data }) => data?.['g_name'] ?? data?.['groupname'],
      }),
    ]),
    ...(usageView === 'summary' ? [] : dayColumns(usageView)),
    numberColumn('du', 'Day Usage'),
    numberColumn('p_du', '%'),
    numberColumn('dw', 'Day Work'),
    numberColumn('p_dw', '%'),
    numberColumn('du_q', 'License Hours'),
    numberColumn('dw_q', 'Work License Hours'),
    ...(usageView === 'summary'
      ? [
          numberColumn<LicenseRecord>('count_days', 'Days'),
          numberColumn<LicenseRecord>('session', 'Sessions'),
        ]
      : []),
  ];
}

function dayColumns(view: DetailGrid['usageView']): Column<LicenseRecord>[] {
  const columns: Column<LicenseRecord>[] = [
    dateColumn('date', 'Date'),
    textColumn('holi_date', 'Holiday'),
  ];
  if (view === 'session') {
    columns.push(
      textColumn('o_time', 'Out Time'),
      textColumn('i_time', 'In Time'),
      columnGroup('Start', [dateColumn('s_date', 'Date'), textColumn('s_time', 'Time')]),
      numberColumn('qty_u', 'Used'),
      numberColumn('qty_b', 'Borrow'),
    );
  }
  return columns;
}

export function usageGroupLabelColumns({
  groupField,
  selectRow,
  settings,
}: DetailGrid): Column<LicenseRecord>[] {
  const group = groupField ?? 'divn';
  const labels: Record<string, string> = {
    divn: settings.divisionLabel,
    dept: settings.departmentLabel,
    g_name: 'Group Name',
    wksn: 'Computer',
  };
  const label = labels[group] ?? 'Group';
  const columns: Column<LicenseRecord>[] = [rowNumberColumn()];
  if (group === 'dept') columns.push(textColumn('divn', settings.divisionLabel));
  if (group === 'g_name') columns.push(textColumn('g_type', 'Group Type'));
  columns.push(selectRow ? linkColumn(group, label, selectRow) : textColumn(group, label));
  return columns;
}

function groupedUsageColumns(grid: DetailGrid): Column<LicenseRecord>[] {
  return [
    ...usageGroupLabelColumns(grid),
    numberColumn('du', 'Day Usage'),
    numberColumn('dw', 'Day Work'),
    numberColumn('du_q', 'License Hours'),
    numberColumn('dw_q', 'Work License Hours'),
    numberColumn('session', 'Sessions'),
    numberColumn('users', 'Users'),
  ];
}

function usageMatrixColumns({ rows, selectRow }: DetailGrid): Column<LicenseRecord>[] {
  const groups = new Set<string>();
  for (const row of rows) {
    for (const field of Object.keys(row)) {
      if (field.startsWith(USAGE_MATRIX_HOURS_PREFIX)) groups.add(field);
    }
  }
  return [
    rowNumberColumn(),
    selectRow ? linkColumn('user_id', 'User ID', selectRow) : textColumn('user_id', 'User ID'),
    textColumn('user_name', 'User Name'),
    numberColumn('total_hours', 'Total Hours'),
    ...Array.from(groups, (field) =>
      numberColumn<LicenseRecord>(field, field.slice(USAGE_MATRIX_HOURS_PREFIX.length)),
    ),
  ];
}
