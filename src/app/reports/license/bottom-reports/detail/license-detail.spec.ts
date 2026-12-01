import { instance } from '../../../../../testing/instances';
import { literal } from '../../../../core/utils/data';
import { organizationRow } from '../../../../../testing/report-fixtures';
import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiService } from '../../../../core/api/api.service';
import { LoginService } from '../../../../core/auth/login.service';
import { BrowserStorage } from '../../../../core/storage/browser-storage.service';
import { ReportHandle, TAB_ID, TabService } from '../../../../features/tabs/tab.service';
import { DataGrid } from '../../../../shared/grid/data-grid';
import { ReportChart } from '../../../../shared/charts/report-chart';
import { LicenseRecord } from '../../shared/report-helpers';

import { LicenseDetail, DEFAULT_DETAIL_SETTINGS } from './license-detail';
import { DetailView } from './detail-queries';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-data-grid',
  template: '',
})
class GridStub {
  readonly rows = input<LicenseRecord[]>([]);
  readonly columns = input<unknown[]>([]);
  readonly loading = input(false);
  readonly emptyText = input('');
  readonly search = input('');
  readonly trackDisplayedRows = input(false);
  readonly displayedRows = output<LicenseRecord[]>();
  readonly filtersCleared = output<void>();
  readonly rowSelected = output<LicenseRecord>();
}
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-report-chart',
  template: '',
})
class ChartStub {
  readonly source = input<unknown>();
  readonly options = input<unknown>();
  readonly label = input('');
  readonly matchSeries = input(false);
  readonly dateDescending = input<boolean>();
  readonly dateOrderChange = output<boolean>();
  readonly retry = output<void>();
}

describe('Shared License detail workspace', () => {
  let call: ReturnType<typeof vi.fn>;
  let openComponent: ReturnType<typeof vi.fn>;
  let setReportHandle: ReturnType<
    typeof vi.fn<(tabId: number, handle: ReportHandle | null) => void>
  >;
  beforeEach(() => {
    call = vi.fn(() =>
      of({
        status: 'PASS',
        message: [{ server: 'srv', lic: 'CAD', user_id: 'u1', du: 3, qty_dp: 4, qty_i: 5 }],
      }),
    );
    setReportHandle = vi.fn<(tabId: number, handle: ReportHandle | null) => void>();
    openComponent = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        { provide: ApiService, useValue: { call } },
        { provide: LoginService, useValue: { user: signal({ userId: 'u' }) } },
        { provide: BrowserStorage, useValue: { get: () => null } },
        { provide: TAB_ID, useValue: 6 },
        { provide: TabService, useValue: { setReportHandle, openComponent } },
      ],
    });
    TestBed.overrideComponent(LicenseDetail, {
      remove: { imports: [DataGrid, ReportChart] },
      add: { imports: [GridStub, ChartStub] },
    });
  });
  async function open(view: DetailView, waitForData = true) {
    const fixture = TestBed.createComponent(LicenseDetail);
    fixture.componentRef.setInput('view', view);
    fixture.componentRef.setInput('row', organizationRow({ server: 'srv', lic: 'CAD' }));
    fixture.componentRef.setInput('range', {
      startDate: new Date(2026, 10, 1),
      endDate: new Date(2026, 10, 15),
      workingDaysOnly: false,
    });
    fixture.componentRef.setInput('settings', {
      ...DEFAULT_DETAIL_SETTINGS,
      workingHoursPerDay: 7,
    });
    if (waitForData) await fixture.whenStable();
    else TestBed.tick();
    return fixture;
  }
  function choose(element: HTMLElement, label: string, value: string): void {
    const fieldLabel = [...element.querySelectorAll('label')].find(
      (item) => item.querySelector('.filter-label')?.textContent?.trim() === label,
    );
    const input =
      fieldLabel?.querySelector<HTMLInputElement | HTMLSelectElement>('input, select') ??
      element.querySelector<HTMLInputElement | HTMLSelectElement>(`[aria-label="${label}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  it('ignores a select value outside the declared report options', async () => {
    const fixture = await open('hours');
    const calls = call.mock.calls.length;
    const element: HTMLElement = fixture.nativeElement;
    choose(element, 'Period', 'invalid-period');
    await fixture.whenStable();
    expect(call).toHaveBeenCalledTimes(calls);
  });
  it('changes utilization period queries while display-only controls do not fetch again', async () => {
    const fixture = await open('utilization');
    const element: HTMLElement = fixture.nativeElement;
    expect(call).toHaveBeenCalledTimes(1);
    element.querySelector<HTMLButtonElement>('button[aria-label="Week"]')!.click();
    await fixture.whenStable();
    expect(call).toHaveBeenCalledTimes(2);
    expect(call.mock.calls[1][0]).toContain('utilization_week(');
    choose(element, 'Plot', 'percentage');
    await fixture.whenStable();
    expect(call).toHaveBeenCalledTimes(2);
  });
  it('updates the daily legend from working days and filtered grid rows without refetching', async () => {
    const workday = { date: '2026-11-03', qty_dp: 4, p_dp: 80, qty_wp: 2 };
    const holiday = { date: '2026-11-04', qty_dp: 8, p_dp: 90, qty_wp: 0, holi_date: 'Y' };
    call.mockReturnValue(of({ status: 'PASS', message: [workday, holiday] }));
    const fixture = await open('utilization');
    const element: HTMLElement = fixture.nativeElement;
    expect(element.textContent).toContain('DP 8 (90%) [1/2 => 50.0%]');
    expect(element.textContent).toContain('DISTINCT USER');
    const grid: GridStub = fixture.debugElement.query(By.directive(GridStub)).componentInstance;
    grid.displayedRows.emit([workday]);
    await fixture.whenStable();
    expect(element.textContent).toContain('DP 4 (80%) [1/1 => 100.0%]');
    const workingDays = [...element.querySelectorAll('app-check-filter')].find(
      (control) => control.textContent?.trim() === 'Working Days',
    )!;
    workingDays.querySelector<HTMLInputElement>('input')!.click();
    await fixture.whenStable();
    expect(grid.rows()).toEqual([workday]);
    expect(call).toHaveBeenCalledTimes(1);
  });
  it('opens Scatter separately and loads points and averages for the selected window', async () => {
    const fixture = await open('utilization');
    const element: HTMLElement = fixture.nativeElement;
    choose(element, 'Start time', '10:00');
    choose(element, 'End time', '17:00');
    await fixture.whenStable();
    element.querySelector<HTMLButtonElement>('button[aria-label="Scatter"]')!.click();
    expect(openComponent).toHaveBeenCalledWith(
      expect.objectContaining({ subMenuName: 'Scatter' }),
      LicenseDetail,
      expect.objectContaining({
        view: 'utilization',
        scope: 'organization',
        scatterWindow: {
          start: '2026-11-01',
          end: '2026-11-15',
          startTime: '10:00',
          endTime: '17:00',
        },
      }),
    );
    expect(element.querySelector('button[aria-label="Date"]')?.getAttribute('aria-pressed')).toBe(
      'true',
    );
    const scatter = TestBed.createComponent(LicenseDetail);
    for (const [name, value] of Object.entries(openComponent.mock.calls[0][2]))
      scatter.componentRef.setInput(name, value);
    await scatter.whenStable();
    expect(call.mock.calls.slice(-2).map(([sql]) => sql)).toEqual([
      "call esms_m.r_organization_utilization_scatter('srv','CAD','2026-11-01','2026-11-15','y');",
      "call esms_m.r_organization_utilization_scatter_avg('srv','CAD','2026-11-01','2026-11-15','10:00','17:00','y');",
    ]);
  });
  it('connects status-bar date and time edits to the same report state and one refreshed query', async () => {
    const fixture = await open('utilization');
    const handle = setReportHandle.mock.calls[0][1]!;
    const controls = handle.controls!();
    controls.dates!.set({ start: '2026-11-05', end: '2026-11-10' });
    controls.times!.set({ startTime: '10:00', endTime: '17:00' });
    await fixture.whenStable();
    expect(call).toHaveBeenCalledTimes(2);
    expect(call.mock.calls.at(-1)![0]).toBe(
      "call esms_m.r_organization_utilization_date('srv','CAD','2026-11-05','2026-11-10','10:00','17:00');",
    );
    expect(
      instance(fixture.nativeElement.querySelector('input[type="time"]'), HTMLInputElement).value,
    ).toBe('10:00');
  });
  it('keeps percentile edits local and hides unsupported heatmap time/parameter controls', async () => {
    const history = await open('history');
    const historyHandle = setReportHandle.mock.calls[0][1]!;
    const count = call.mock.calls.length;
    historyHandle.controls!().parameters!.set({ percentile: 90 });
    await history.whenStable();
    expect(call).toHaveBeenCalledTimes(count);
    const percentile = [...instance(history.nativeElement, HTMLElement).querySelectorAll('label')]
      .find((label) => label.textContent?.trim().startsWith('Percentile'))!
      .querySelector('input')!;
    expect(percentile.value).toBe('90');
    history.destroy();
    await open('heatmap');
    const heatmapHandle = setReportHandle.mock.calls.at(-1)![1]!;
    expect(heatmapHandle.controls!().dates).toBeDefined();
    expect(heatmapHandle.controls!().times).toBeUndefined();
    expect(heatmapHandle.controls!().parameters).toBeUndefined();
  });
  it('shows History point totals and only refetches the peak series on reduction changes', async () => {
    call.mockImplementation((sql: string) =>
      of({
        status: 'PASS',
        message: sql.includes('history_1(')
          ? [{ total: 1200, p100: 60, pp100: 5 }]
          : [
              { qty_dp: 2, qty_i: 10 },
              { qty_dp: 5, qty_i: 12 },
            ],
      }),
    );
    const fixture = await open('history');
    const page: HTMLElement = fixture.nativeElement;
    expect(page.textContent).toContain('X-axis Count: 2');
    expect(page.textContent).toContain('Total Data Points: 1,200');
    expect(page.textContent).toContain('100% Utilized Points: 60');
    expect(page.textContent).toContain('Percentage of 100%: 5%');
    expect(fixture.debugElement.query(By.directive(GridStub))).toBeNull();
    const reduction = page.querySelector<HTMLInputElement>('input[type="number"]')!;
    reduction.value = '2';
    reduction.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
    expect(call).toHaveBeenCalledTimes(3);
    expect(call.mock.calls.at(-1)?.[0]).toContain("'Y','2');");
    const days = [...page.querySelectorAll('app-check-filter')].find(
      (control) => control.textContent?.trim() === 'Working Days',
    )!;
    days.querySelector<HTMLInputElement>('input')!.click();
    await fixture.whenStable();
    expect(call.mock.calls.slice(-2).map(([sql]) => sql)).toEqual(
      expect.arrayContaining([
        expect.stringContaining("history('srv','CAD','2026-11-01','2026-11-15','','2');"),
        expect.stringContaining("history_1('srv','CAD','2026-11-01','2026-11-15','');"),
      ]),
    );
  });
  it('starts with Heatmap quantities and newest day first, and changes display without refetching', async () => {
    call.mockReturnValue(
      of({
        status: 'PASS',
        message: [
          {
            c_date: '2026-11-02',
            c_hour: '09',
            p_qty_p: 70,
            p_qty_a: 40,
            qty_i: 10,
            qty_p: 7,
            qty_a: 4,
          },
          {
            c_date: '2026-11-03',
            c_hour: '09',
            p_qty_p: 50,
            p_qty_a: 30,
            qty_i: 10,
            qty_p: 5,
            qty_a: 3,
          },
          { c_date: '2026-11-04', c_hour: '09', p_qty_p: 90, holi_date: 'Y' },
        ],
      }),
    );
    const fixture = await open('heatmap');
    const chart = instance(
      fixture.debugElement.query(By.directive(ChartStub)).componentInstance,
      ChartStub,
    );
    expect(chart.options()).toMatchObject({
      chart: { height: 84 },
      yAxis: { categories: ['2026-11-03', '2026-11-02'] },
    });
    expect(chart.dateDescending()).toBe(true);
    chart.dateOrderChange.emit(false);
    await fixture.whenStable();
    expect(chart.options()).toMatchObject({ yAxis: { categories: ['2026-11-02', '2026-11-03'] } });
    expect(call).toHaveBeenCalledOnce();
  });
  it('never sends invalid calendar dates or reversed time windows to the backend', async () => {
    const fixture = await open('utilization');
    const element: HTMLElement = fixture.nativeElement;
    choose(element, 'From', '2027-01-01');
    await fixture.whenStable();
    expect(call).toHaveBeenCalledTimes(1);
    expect(element.querySelector('[role="alert"]')?.textContent).toContain('Choose valid dates');
    choose(element, 'From', '2026-11-02');
    await fixture.whenStable();
    expect(call).toHaveBeenCalledTimes(2);
  });
  it('renders QOS totals and recalculates mode, percentage and usage hours without fetching', async () => {
    call.mockImplementation((sql: string) =>
      of({
        status: 'PASS',
        message: (sql.includes('_qos_1(') ? [0, 14, 14, 28] : [0, 2, 2, 4]).map((used) => ({
          used,
        })),
      }),
    );
    const fixture = await open('qos');
    const element: HTMLElement = fixture.nativeElement;
    expect(call).toHaveBeenCalledTimes(2);
    expect(element.textContent).toContain('Total Days: 4');
    expect(element.textContent).toContain('Unused Days: 1');
    expect(element.textContent).toContain('QOS not achievable');

    const percentage = [...element.querySelectorAll('label')]
      .find((label) => label.textContent?.includes('Percentage'))
      ?.querySelector('input');
    expect(percentage?.value).toBe('90');
    if (!percentage) throw new Error('Missing Percentage input.');
    percentage.value = '50';
    percentage.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
    expect(element.textContent).toContain('License Required: 2.5');

    const usageToggle = [...element.querySelectorAll('app-check-filter')]
      .find((filter) => filter.textContent?.includes('Hours Per Day'))
      ?.querySelector('input, button');
    if (!(usageToggle instanceof HTMLElement)) throw new Error('Missing Hours Per Day checkbox.');
    usageToggle.click();
    await fixture.whenStable();
    expect(element.textContent).toContain('License Required (Usage): 2.5');
    choose(element, 'Hours Per Day', '14');
    await fixture.whenStable();
    expect(element.textContent).toContain('License Required (Usage): 1.5');

    choose(element, 'QOS mode', 'actual');
    await fixture.whenStable();
    expect(element.textContent).toContain('License Required: 3');
    expect(element.textContent).toContain('X-axis Count: 2');
    expect(call).toHaveBeenCalledTimes(2);

    choose(element, 'QOS category', 'points');
    await fixture.whenStable();
    expect(call).toHaveBeenCalledTimes(3);
    expect(call.mock.calls.at(-1)?.[0]).toContain("r_organization_qos('srv','CAD','','24'");
    expect(element.textContent).toContain('Total Data Points: 4');
  });

  it('waits for the configured large-issue reduction before running either QOS procedure', async () => {
    const fixture = TestBed.createComponent(LicenseDetail);
    fixture.componentRef.setInput('view', 'qos');
    fixture.componentRef.setInput(
      'row',
      organizationRow({ server: 'srv', lic: 'CAD', l_qty_i: 5001 }),
    );
    fixture.componentRef.setInput('range', {
      startDate: new Date(2026, 10, 1),
      endDate: new Date(2026, 10, 15),
    });
    fixture.componentRef.setInput('settings', {
      ...DEFAULT_DETAIL_SETTINGS,
      qosReductionThreshold: 5000,
    });
    await fixture.whenStable();
    expect(call).not.toHaveBeenCalled();
    const element: HTMLElement = fixture.nativeElement;
    const panel = element.querySelector('[aria-label="QOS reduction"]');
    expect(panel?.querySelector('input')?.value).toBe('10000');
    panel?.querySelector('button')?.click();
    await fixture.whenStable();
    expect(call).toHaveBeenCalledTimes(2);
    expect(call.mock.calls.map(([sql]) => sql)).toEqual(
      expect.arrayContaining([
        "call esms_m.r_organization_qos('srv','CAD','date','24','Y','10000','2026-11-01','2026-11-15','00:00','24:00');",
        "call esms_m.r_organization_qos_1('srv','CAD','24','Y','10000','2026-11-01','2026-11-15');",
      ]),
    );
  });
  it('opens Usage Daywise Summary for the selected user and allows clearing that selection', async () => {
    const fixture = await open('usage');
    const grid: GridStub = fixture.debugElement.query(By.directive(GridStub)).componentInstance;
    grid.rowSelected.emit(grid.rows()[0]);
    await fixture.whenStable();
    expect(call.mock.calls.at(-1)![0]).toContain('organization_usage_1(');
    expect(fixture.nativeElement.textContent).toContain('Clear user: u1');
  });
  it('keeps Usage rows scoped to the selected license', async () => {
    call.mockReturnValue(
      of({
        status: 'PASS',
        message: [
          { lic: 'CAD', user_id: 'cad-user' },
          { lic: 'OTHER', user_id: 'other-user' },
        ],
      }),
    );
    const fixture = await open('usage');
    const grid: GridStub = fixture.debugElement.query(By.directive(GridStub)).componentInstance;
    expect(grid.rows()).toEqual([{ lic: 'CAD', user_id: 'cad-user' }]);
  });
  it.each(literal(['utilization', 'heatmap', 'qos', 'hours', 'longDuration']))(
    'uses the visible native field labels without conflicting ARIA names in %s',
    async (view) => {
      const fixture = await open(view);
      const element: HTMLElement = fixture.nativeElement;
      const controls = element.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
        'label input, label select',
      );
      expect(controls.length).toBeGreaterThan(0);
      for (const control of controls) {
        expect(Array.from(control.labels ?? [])).toContain(control.closest('label'));
        if (!control.closest('label')?.textContent?.trim()) continue;
        expect(control.hasAttribute('aria-label')).toBe(false);
        expect(control.hasAttribute('aria-labelledby')).toBe(false);
      }
    },
  );
  it('loads debug session details for the clicked license only', async () => {
    call.mockReturnValue(
      of({
        status: 'PASS',
        message: [
          {
            server: 'audit',
            lic: 'OTHER',
            user_id: 'u1',
            user_name: 'User One',
            api_only: 'extra',
          },
        ],
      }),
    );
    const fixture = await open('debugData');
    const grid = instance(
      fixture.debugElement.query(By.directive(GridStub)).componentInstance,
      GridStub,
    );
    expect(grid.columns()).toContainEqual(
      expect.objectContaining({
        headerName: 'User',
        children: expect.arrayContaining([
          expect.objectContaining({ field: 'user_id' }),
          expect.objectContaining({ field: 'user_name' }),
        ]),
      }),
    );
    expect(grid.columns()).not.toContainEqual(expect.objectContaining({ field: 'api_only' }));
    grid.rowSelected.emit({ server: 'audit', lic: 'OTHER' });
    await fixture.whenStable();
    expect(call.mock.calls.at(-1)![0]).toBe(
      "call esms_m.r_license_debug_data_1('audit','OTHER','2026-11-01','2026-11-15');",
    );
    const sessionGrid = instance(
      fixture.debugElement.queryAll(By.directive(GridStub))[1].componentInstance,
      GridStub,
    );
    expect(sessionGrid.columns()).toContainEqual(
      expect.objectContaining({
        headerName: 'User',
        children: expect.arrayContaining([
          expect.objectContaining({ field: 'user_id' }),
          expect.objectContaining({ field: 'user_name' }),
        ]),
      }),
    );
    expect(sessionGrid.columns()).not.toContainEqual(
      expect.objectContaining({ field: 'api_only' }),
    );
  });
  it('maintains independent grid/chart requests and cancels all of them on destruction', async () => {
    const responses: Subject<unknown>[] = [];
    call.mockImplementation(() => {
      const response = new Subject<unknown>();
      responses.push(response);
      return response;
    });
    const fixture = await open('utilizationHours', false);
    expect(responses).toHaveLength(2);
    expect(call.mock.calls[0][0]).toContain('date_2(');
    expect(call.mock.calls[1][0]).toContain('month_1(');
    fixture.destroy();
    expect(responses.every((response) => !response.observed)).toBe(true);
    expect(setReportHandle).toHaveBeenLastCalledWith(6, null);
  });
});
