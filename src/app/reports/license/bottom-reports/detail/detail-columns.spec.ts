import { GridFixture } from '../../../../../testing/grid-fixture';
import type { ColDef } from 'ag-grid-community';
import { describe, expect, it, vi } from 'vitest';
import { Column } from '../../../../shared/grid/columns';
import { LicenseRecord } from '../../shared/report-helpers';
import { DEFAULT_DETAIL_SETTINGS } from './license-detail';
import { DetailView } from './detail-queries';
import { detailColumns } from './detail-columns';
import type { DetailGrid } from './detail-request';

function leafColumns(columns: Column<LicenseRecord>[]): ColDef<LicenseRecord>[] {
  return columns.flatMap((column) =>
    'children' in column ? leafColumns(column.children) : [column],
  );
}
const grid: DetailGrid = {
  settings: DEFAULT_DETAIL_SETTINGS,
  scope: 'organization',
  granularity: 'date',
  usageView: 'summary',
  rows: [{ user_id: 'u1', company_extra: 'extra' }],
};

describe('Shared detail columns', () => {
  it.each([
    'date',
    'month',
    'hours',
    'usage',
    'utilizationHours',
    'checkoutUser',
    'longDuration',
    'borrow',
    'denial',
    'assetInfo',
    'debugData',
    'utilization',
    'checkoutCount',
  ] satisfies DetailView[])(
    'keeps the declared columns independent of response fields for %s',
    (view) => {
      const columns = leafColumns(detailColumns(view, grid));
      const fields = columns.map((column) => column.field).filter(Boolean);
      expect(fields).not.toContain('company_extra');
      expect(columns.map((column) => column.colId)).toContain('sno');
      expect(columns.map((column) => column.field)).toEqual(
        leafColumns(detailColumns(view, { ...grid, rows: [] })).map((column) => column.field),
      );
      expect(new Set(fields).size).toBe(fields.length);
    },
  );

  it('calculates checkout license hours from duration and quantity, including string API values', () => {
    const columns = leafColumns(detailColumns('checkoutUser', grid));
    const getter = columns.find((column) => column.colId === 'lic_hrs')!.valueGetter;
    expect(typeof getter).toBe('function');
    if (typeof getter !== 'function') throw new Error('Missing license-hours calculation');
    const row: LicenseRecord = { du: '1.5', qty_u: '4' };
    using gridFixture = new GridFixture(row);
    expect(getter(gridFixture.valueParams(row))).toBe(6);
  });

  it('shows Debug Data event fields when the response also contains license identity', () => {
    const rows = [
      { sw_name: 'CAD', server: 'srv', location: 'Office', lic: 'OTHER', user_id: 'u1' },
    ];
    const fields = leafColumns(detailColumns('debugData', { ...grid, rows })).map(
      ({ field }) => field,
    );
    expect(fields).toEqual(expect.arrayContaining(['user_id', 'user_name', 'wksn', 'info']));
    for (const field of ['sw', 'sw_name', 'server', 'location', 'lic']) {
      expect(fields).not.toContain(field);
    }
  });

  it('renders the Usage group and matrix columns from their own declarations', () => {
    const selectRow = vi.fn();
    const grouped = leafColumns(detailColumns('usage', { ...grid, groupField: 'dept', selectRow }));
    expect(grouped).toContainEqual(
      expect.objectContaining({
        field: 'dept',
        onCellClicked: expect.any(Function),
      }),
    );
    const matrix = leafColumns(
      detailColumns('usage', {
        ...grid,
        usageView: 'matrix',
        rows: [{ user_id: 'u1', 'hours: Design': 2, company_extra: 'extra' }],
      }),
    );
    expect(matrix.flatMap((column) => column.field ?? [])).toEqual([
      'user_id',
      'user_name',
      'total_hours',
      'hours: Design',
    ]);
    expect(matrix.at(-1)?.headerName).toBe('Design');
  });
});
