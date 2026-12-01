import {
  percentField,
  quantityField,
  type UsageOption,
} from '../../../shared/filters/option-filter';
import { literal } from '../../../core/utils/data';
import {
  columnGroup,
  compactColumn,
  dateColumn,
  linkColumn,
  numberColumn,
  percentColumn,
  rowNumberColumn,
  textColumn,
  type Column,
} from '../../../shared/grid/columns';
import type { ReportSettings } from '../../../shared/report-state/report-settings.service';
import type { OrganizationRow } from '../organization/organization.data';
import type { LicenseScope } from './grouped-reports';

export interface SidebarLicenseRow extends OrganizationRow {
  config?: string;
  qty_i?: number;
}

type Layout =
  | { kind: 'configuration' }
  | { kind: 'dashboard'; scope: 'division' | 'department' }
  | { kind: 'personal'; scope: LicenseScope };

const USAGE_COLUMNS: readonly { id: UsageOption; label: string }[] = [
  { id: 'DP', label: 'Day Peak' },
  { id: 'DA', label: 'Day Avg' },
  { id: 'DPM', label: 'Day Peak Mean' },
  { id: 'DAM', label: 'Day Avg Mean' },
  { id: 'WP', label: 'Work Peak' },
  { id: 'WA', label: 'Work Avg' },
  { id: 'WPM', label: 'Work Peak Mean' },
  { id: 'WAM', label: 'Work Avg Mean' },
];

export function sidebarLicenseColumns(
  layout: Layout,
  settings: ReportSettings,
  selectRow?: (row: SidebarLicenseRow) => void,
): Column<SidebarLicenseRow>[] {
  const configuration = layout.kind === 'configuration';
  const scope = configuration ? 'organization' : layout.scope;
  const hasCapacity = scope === 'organization' || scope === 'group';
  const issuedWidth = configuration ? 90 : 100;
  return [
    { ...rowNumberColumn(), width: 60, pinned: 'left', lockPosition: 'left' },
    ...identityColumns(layout, settings, selectRow),
    columnGroup('Issued', [
      numberColumn('l_qty_i', 'Last', { width: issuedWidth }),
      numberColumn(configuration ? 'qty_i' : 'max_qty_i', 'Max', {
        width: issuedWidth,
        hide: true,
      }),
    ]),
    ...(hasCapacity
      ? [
          columnGroup<SidebarLicenseRow>('Reserved', [
            numberColumn('l_qty_r', 'Last', { width: 90 }),
            numberColumn(scope === 'group' ? 'max_qty_r' : 'qty_r', 'Max', {
              width: 90,
              hide: true,
            }),
          ]),
        ]
      : []),
    numberColumn('qty_db', 'Borrow', { width: 80 }),
    ...usageColumns(layout, settings),
    ...hoursColumns(layout, settings, hasCapacity),
    numberColumn('di', 'User', { width: 90 }),
    ...(hasCapacity
      ? [numberColumn<SidebarLicenseRow>('ndivn', settings.divisionLabel, { width: 70 })]
      : []),
    ...(scope === 'department'
      ? []
      : [numberColumn<SidebarLicenseRow>('ndept', settings.departmentLabel, { width: 70 })]),
    numberColumn('de', 'Denial Count', { width: 75, hide: true }),
    numberColumn('ad', 'Denial Users', { width: 75, hide: true }),
    numberColumn('td', 'True Denial', { width: 75 }),
    columnGroup('Days', [
      numberColumn('w_days', scope === 'organization' ? 'Working' : 'Usage', { width: 90 }),
      numberColumn('days', 'License', { width: 90, hide: scope !== 'organization' }),
    ]),
    ...(scope === 'organization' ? [fullUsageDays()] : []),
    ...(configuration ? [] : licenseStatusColumns()),
  ];
}

function identityColumns(
  layout: Layout,
  settings: ReportSettings,
  selectRow?: (row: SidebarLicenseRow) => void,
): Column<SidebarLicenseRow>[] {
  if (layout.kind === 'configuration') {
    const options = literal({ width: 150, pinned: 'left', filter: 'agSetColumnFilter' });
    return [
      selectRow
        ? linkColumn('config', 'Configuration', selectRow, options)
        : textColumn('config', 'Configuration', options),
    ];
  }
  const softwareOptions = literal({ width: 100, pinned: 'left' });
  const columns: Column<SidebarLicenseRow>[] = [
    selectRow
      ? linkColumn('sw', 'Software', selectRow, softwareOptions)
      : textColumn('sw', 'Software', softwareOptions),
    textColumn('server', 'Server', { width: 150, pinned: 'left' }),
    textColumn('location', 'Location', { width: 100, hide: true, pinned: 'left' }),
    textColumn('lic', 'License', { width: 150, hide: true, pinned: 'left' }),
    textColumn('lic_name', 'Feature', { width: 150, pinned: 'left' }),
  ];
  const division = settings.divisionName ?? settings.divisionLabel;
  const department = settings.departmentName ?? settings.departmentLabel;
  if (layout.kind === 'dashboard') {
    if (layout.scope === 'department') columns.push(textColumn('divn', division, { width: 150 }));
    return columns;
  }
  if (layout.scope === 'division' || layout.scope === 'department') {
    columns.push(textColumn('divn', division, { width: 150, pinned: 'left' }));
  }
  if (layout.scope === 'department') {
    columns.push(textColumn('dept', department, { width: 150, pinned: 'left' }));
  }
  if (layout.scope === 'group') {
    columns.push(
      columnGroup('Group', [
        textColumn('g_type', 'Type', { width: 100, pinned: 'left' }),
        textColumn('g_name', 'Name', { width: 150, pinned: 'left' }),
      ]),
    );
  }
  return columns;
}

function usageColumns(layout: Layout, settings: ReportSettings): Column<SidebarLicenseRow>[] {
  const personalGroup = layout.kind === 'personal' && layout.scope === 'group';
  return USAGE_COLUMNS.map(({ id, label }) => {
    const hide = id !== 'DP' && id !== 'WP';
    const narrow = layout.kind === 'dashboard' || (personalGroup && id.startsWith('W') && hide);
    return columnGroup<SidebarLicenseRow>(label, [
      numberColumn(quantityField(id), 'Qty', { width: narrow ? 80 : 90, hide }),
      percentColumn(percentField(id), '%', settings, { width: 60, hide }),
    ]);
  });
}

function hoursColumns(
  layout: Layout,
  settings: ReportSettings,
  hasCapacity: boolean,
): Column<SidebarLicenseRow>[] {
  if (hasCapacity) {
    return [
      {
        ...columnGroup<SidebarLicenseRow>(`License Hours - ${settings.workingHoursPerDay} Hrs`, [
          compactColumn('tot_du_q', 'Used', { width: 90 }),
          compactColumn('tlh_24', 'Available', { width: 100 }),
          percentColumn('per_tot_du_q', '%', settings, { width: 75 }),
        ]),
        groupId: 'license-hours',
      },
    ];
  }
  return layout.kind === 'personal'
    ? [compactColumn('tot_du_q', 'License Hours Used', { width: 90 })]
    : [];
}

function fullUsageDays(): Column<SidebarLicenseRow> {
  return columnGroup('100%', [
    numberColumn('w_dp_days', 'Working', { width: 90 }),
    numberColumn('dp_days', 'License', { width: 90 }),
  ]);
}

function licenseStatusColumns(): Column<SidebarLicenseRow>[] {
  return [
    dateColumn('expiry', 'Expiry', { width: 100 }),
    dateColumn('start_date', 'Enrolled Date', { width: 140, hide: true }),
    dateColumn('last_date', 'Collected Date', { width: 140 }),
    textColumn('status', 'Status', { width: 85 }),
  ];
}
