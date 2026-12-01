import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { instance } from '../../../testing/instances';
import { GridFixture } from '../../../testing/grid-fixture';
import { ApiService } from '../../core/api/api.service';
import { DataGrid } from '../../shared/grid/data-grid';
import type { Column } from '../../shared/grid/columns';
import { ReportActionBar } from '../../shared/report-action-bar/report-action-bar';
import type { LicenseRecord } from '../license/shared/report-helpers';
import { DashboardAgent } from './dashboard-agent';
import { filterAgentComputers } from './dashboard-agent-details';

@Component({
  selector: 'app-data-grid',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class GridStub {
  readonly rows = input<readonly LicenseRecord[]>([]);
  readonly columns = input<Column<LicenseRecord>[]>([]);
  readonly search = input('');
  readonly loading = input(false);
  readonly emptyText = input('');
  readonly filtersCleared = output<void>();
}

describe('Agent dashboard inventory', () => {
  it('calls Linux summary and inventory procedures and passes only the selected list fields to the grid', async () => {
    const responses = new Map<string, LicenseRecord[]>([
      ['call esms_n.r_agent_dashboard_linux_summary();', [{ wksn_cnt: 2 }]],
      [
        'call esms_n.r_lx_cc_computer_env_list();',
        [{ env: 'PATH', w_count: 2, val: 'hidden value' }],
      ],
      ['call esms_n.r_lx_cc_computer();', [{ os: 'Linux', ram: 8, wksn: 'hidden identifier' }]],
      [
        "call esms_n.r_lx_cc_computer_env_wksn('PATH');",
        [{ wksn: 'hidden identifier', val: 'hidden value' }],
      ],
    ]);
    const call = vi.fn((sql: string) => of({ status: 'PASS', message: responses.get(sql) ?? [] }));
    TestBed.configureTestingModule({ providers: [{ provide: ApiService, useValue: { call } }] });
    TestBed.overrideComponent(DashboardAgent, {
      remove: { imports: [DataGrid] },
      add: { imports: [GridStub] },
    });
    const fixture = TestBed.createComponent(DashboardAgent);
    fixture.componentRef.setInput('menu', {
      mainMenuName: 'DASHBOARD',
      subMenuName: 'Agent (Linux)',
    });
    await fixture.whenStable();

    const grid = instance(
      fixture.debugElement.query(By.directive(GridStub)).componentInstance,
      GridStub,
    );
    expect(call).toHaveBeenCalledWith('call esms_n.r_agent_dashboard_linux_summary();');
    expect(call).toHaveBeenCalledWith('call esms_n.r_lx_cc_computer();');
    expect(grid.rows()[0]).toMatchObject({ os: 'Linux', ram: 8 });
    expect(grid.rows()[0]).not.toHaveProperty('wksn');
    expect(grid.columns().slice(0, 3)).toMatchObject([
      { colId: 'sno', width: 60, pinned: null, lockPosition: 'left' },
      { colId: 'wksn', headerName: 'Computer', width: 140, valueGetter: expect.any(Function) },
      { colId: 'ip', headerName: 'IP' },
    ]);
    expect(grid.columns().slice(-2)).toMatchObject([
      { headerName: 'Last Updated', children: [{ field: 'date' }, { field: 'u_time' }] },
      {
        headerName: 'Status',
        children: [
          { field: 'a_status', hide: true },
          { field: 'c_status', hide: true },
        ],
      },
    ]);

    const bar = instance(
      fixture.debugElement.query(By.directive(ReportActionBar)).componentInstance,
      ReportActionBar,
    );
    bar.actionSelected.emit('r_lx_cc_computer_env_list');
    await fixture.whenStable();
    expect(call).toHaveBeenCalledWith('call esms_n.r_lx_cc_computer_env_list();');
    expect(grid.rows()).toEqual([{ env: 'PATH', w_count: 2 }]);
    expect(grid.columns().slice(1)).toMatchObject([
      { field: 'env', headerName: 'Variable', width: 350 },
      { field: 'w_count', headerName: 'Computer Count', width: 150 },
    ]);

    const count = grid.columns().find((column) => 'field' in column && column.field === 'w_count');
    const row = grid.rows()[0];
    using gridEvent = new GridFixture(row);
    if (!count || !('onCellClicked' in count)) throw new Error('Missing count link');
    count.onCellClicked?.(gridEvent.click(row));
    await fixture.whenStable();

    const detail = instance(
      fixture.debugElement.queryAll(By.directive(GridStub))[1].componentInstance,
      GridStub,
    );
    expect(call).toHaveBeenCalledWith("call esms_n.r_lx_cc_computer_env_wksn('PATH');");
    expect(detail.rows()).toEqual([{}]);
    bar.actionSelected.emit('r_lx_cc_computer_user_list');
    await fixture.whenStable();
    expect(fixture.debugElement.queryAll(By.directive(GridStub))).toHaveLength(1);
    expect(
      grid.columns().find((column) => 'field' in column && column.field === 'w_count'),
    ).not.toHaveProperty('onCellClicked');
  });

  it('keeps uncollected computers and honors the company date boundaries', () => {
    const rows = [
      { date: '2026-10-24' },
      { date: '25-Oct-2026' },
      { date: '2026-10-26' },
      { date: '' },
    ];
    const today = new Date(2026, 10, 24);
    expect(filterAgentComputers(rows, '30', '', today)).toEqual([rows[0], rows[1], rows[3]]);
    expect(filterAgentComputers(rows, 'custom', '2026-10-25', today)).toEqual([rows[0], rows[3]]);
  });
});
