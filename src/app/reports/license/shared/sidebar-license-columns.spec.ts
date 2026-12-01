import { describe, expect, it } from 'vitest';
import { DEFAULT_REPORT_SETTINGS } from '../../../shared/report-state/report-settings.service';
import {
  applyColumnVisibility,
  readColumnVisibility,
} from '../../../shared/grid/column-visibility';
import { sidebarLicenseColumns } from './sidebar-license-columns';

const settings = {
  ...DEFAULT_REPORT_SETTINGS,
  divisionLabel: 'Divn',
  departmentLabel: 'Dept',
  divisionName: 'Business Unit',
  departmentName: 'Team',
  workingHoursPerDay: 7,
};

describe('Company sidebar license grid layouts', () => {
  it('shows Configuration identity and aggregate fields rather than license detail columns', () => {
    const columns = sidebarLicenseColumns({ kind: 'configuration' }, settings);
    expect(columns.slice(0, 4)).toMatchObject([
      { colId: 'sno', width: 60, pinned: 'left' },
      { field: 'config', headerName: 'Configuration', width: 150, pinned: 'left' },
      { headerName: 'Issued', children: [{ field: 'l_qty_i' }, { field: 'qty_i', hide: true }] },
      { headerName: 'Reserved', children: [{ field: 'l_qty_r' }, { field: 'qty_r', hide: true }] },
    ]);
    expect(columns.map(({ headerName }) => headerName).slice(-2)).toEqual(['Days', '100%']);
    expect(columns.find(({ headerName }) => headerName === 'License Hours - 7 Hrs')).toMatchObject({
      children: [{ field: 'tot_du_q' }, { field: 'tlh_24' }, { field: 'per_tot_du_q' }],
    });
  });

  it('uses the selected Dashboard scope for identities, totals, and metric widths', () => {
    const division = sidebarLicenseColumns({ kind: 'dashboard', scope: 'division' }, settings);
    const department = sidebarLicenseColumns({ kind: 'dashboard', scope: 'department' }, settings);
    expect(division[6]).toMatchObject({ headerName: 'Issued' });
    expect(department[6]).toMatchObject({ field: 'divn', headerName: 'Business Unit', width: 150 });
    expect(department[6]).not.toHaveProperty('pinned');
    expect(division).toContainEqual(
      expect.objectContaining({ field: 'ndept', headerName: 'Dept' }),
    );
    expect(department).not.toContainEqual(expect.objectContaining({ field: 'ndept' }));
    expect(division.find(({ headerName }) => headerName === 'Day Peak')).toMatchObject({
      children: [
        { field: 'qty_dp', width: 80 },
        { field: 'p_dp', width: 60 },
      ],
    });
    for (const columns of [division, department]) {
      expect(columns.map(({ headerName }) => headerName)).not.toContain('Reserved');
      expect(columns.find(({ headerName }) => headerName === 'Days')).toMatchObject({
        children: [
          { field: 'w_days', headerName: 'Usage' },
          { field: 'days', hide: true },
        ],
      });
    }
  });

  it('keeps the personal Division, Department, and Group layouts distinct', () => {
    const division = sidebarLicenseColumns({ kind: 'personal', scope: 'division' }, settings);
    const department = sidebarLicenseColumns({ kind: 'personal', scope: 'department' }, settings);
    const group = sidebarLicenseColumns({ kind: 'personal', scope: 'group' }, settings);

    expect(division[6]).toMatchObject({ field: 'divn', pinned: 'left' });
    expect(department[7]).toMatchObject({ field: 'dept', headerName: 'Team', pinned: 'left' });
    expect(department).toContainEqual(
      expect.objectContaining({ field: 'tot_du_q', headerName: 'License Hours Used' }),
    );
    expect(group[6]).toMatchObject({
      headerName: 'Group',
      children: [
        { field: 'g_type', headerName: 'Type', width: 100, pinned: 'left' },
        { field: 'g_name', headerName: 'Name', width: 150, pinned: 'left' },
      ],
    });
    expect(group.find(({ headerName }) => headerName === 'Reserved')).toMatchObject({
      children: [{ field: 'l_qty_r' }, { field: 'max_qty_r', hide: true }],
    });
    expect(group.map(({ headerName }) => headerName)).not.toContain('100%');
  });

  it('keeps the report defaults unless an explicit saved column setting overrides them', () => {
    const columns = sidebarLicenseColumns({ kind: 'personal', scope: 'department' }, settings);
    const restored = applyColumnVisibility(
      columns,
      readColumnVisibility([{ colId: 'p_wa', hide: false }], {}),
    );
    expect(restored[6]).toMatchObject({ field: 'divn', pinned: 'left' });
    expect(restored[6]).not.toHaveProperty('hide', true);
    expect(restored.find(({ headerName }) => headerName === 'Work Avg')).toMatchObject({
      children: [
        { field: 'qty_wa', hide: true },
        { field: 'p_wa', hide: false },
      ],
    });
  });
});
