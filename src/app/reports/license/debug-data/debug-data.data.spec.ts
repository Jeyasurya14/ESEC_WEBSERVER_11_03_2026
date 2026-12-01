import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { GridFixture } from '../../../../testing/grid-fixture';
import { instance } from '../../../../testing/instances';
import { ApiService } from '../../../core/api/api.service';
import { BrowserStorage, StorageKey } from '../../../core/storage/browser-storage.service';
import type { Column } from '../../../shared/grid/columns';
import { DataGrid } from '../../../shared/grid/data-grid';
import { loadReport } from '../../report-registry';
import {
  debugDataCall,
  debugDataColumns,
  debugRecordsCall,
  type DebugDataRow,
} from './debug-data.data';
import { DebugData } from './debug-data';
import { DebugRecords } from './debug-records';

@Component({
  selector: 'app-data-grid',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class GridStub {
  readonly rows = input<unknown[]>([]);
  readonly columns = input<Column<DebugDataRow>[]>([]);
  readonly search = input('');
  readonly loading = input(false);
  readonly emptyText = input('');
  readonly rowCount = output<string>();
  readonly filtersCleared = output<void>();
}

const license: DebugDataRow = { sw_name: 'CAD', server: 'srv', location: '', lic: "O'Brien" };

describe('License Debug Data data rules', () => {
  it('calls r_license_debug_data with no arguments', () => {
    expect(debugDataCall()).toBe('call esms_m.r_license_debug_data();');
  });

  it('hides the location column by default', () => {
    const location = debugDataColumns().find(
      (column) => 'field' in column && column.field === 'location',
    );
    expect(location && 'hide' in location ? location.hide : undefined).toBe(true);
  });

  it('validates the selected license and date window', () => {
    expect(debugRecordsCall(license, { start: '2026-11-15', end: '2026-11-01' })).toBeNull();
    expect(
      debugRecordsCall({ ...license, lic: '' }, { start: '2026-11-01', end: '2026-11-15' }),
    ).toBeNull();
  });

  it('opens the sidebar report and displays records on the left using the saved dates', async () => {
    const menu = { mainMenuName: 'LICENSE', subMenuName: 'Debug Data' };
    expect(await loadReport(menu)).toBe(DebugData);
    const event = { type: 'OUT', user_id: 'u1', c_date: '2026-11-04', info: 'Checkout' };
    const call = vi.fn((sql: string) =>
      of({ status: 'PASS', message: sql === debugDataCall() ? [license] : [event] }),
    );
    const saved = new Map<string, string>([
      [StorageKey.reportStartDate, '2026-11-01'],
      [StorageKey.reportEndDate, '2026-11-15'],
    ]);
    TestBed.configureTestingModule({
      providers: [
        { provide: ApiService, useValue: { call } },
        { provide: BrowserStorage, useValue: { get: (key: string) => saved.get(key) ?? null } },
      ],
    });
    for (const report of [DebugData, DebugRecords]) {
      TestBed.overrideComponent(report, {
        remove: { imports: [DataGrid] },
        add: { imports: [GridStub] },
      });
    }

    const fixture = TestBed.createComponent(DebugData);
    fixture.componentRef.setInput('menu', menu);
    await fixture.whenStable();
    const grid = instance(
      fixture.debugElement.query(By.directive(GridStub)).componentInstance,
      GridStub,
    );
    expect(grid.rows()).toEqual([license]);
    const link = grid.columns().find((column) => 'field' in column && column.field === 'lic');
    if (!link || !('onCellClicked' in link)) throw new Error('Missing license link');
    using gridFixture = new GridFixture(license);
    link.onCellClicked?.(gridFixture.click(license));
    await fixture.whenStable();

    expect(call).toHaveBeenCalledWith(
      "call esms_m.r_license_debug_data_1('srv','O''Brien','2026-11-01','2026-11-15');",
    );
    const panel = fixture.debugElement.query(
      By.css('.debug-data-layout.with-records > app-license-debug-records:first-child'),
    );
    const records = instance(panel.query(By.directive(GridStub)).componentInstance, GridStub);
    expect(records.rows()).toEqual([event]);
    expect(records.columns()).toContainEqual(expect.objectContaining({ field: 'info' }));
    expect(grid.rows()).toEqual([license]);
  });
});
