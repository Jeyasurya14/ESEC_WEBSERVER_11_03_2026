import { instance } from '../../../testing/instances';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HomeComponent } from './home.component';
import { LoginService } from '../../core/auth/login.service';
import { of } from 'rxjs';
import { ApiService } from '../../core/api/api.service';
import { BrowserStorage, StorageKey } from '../../core/storage/browser-storage.service';
import { ReportSettingsService } from '../../shared/report-state/report-settings.service';
import { LicenseSummary } from '../../reports/license/bottom-reports/summary/license-summary';

// Test-only view data. Runtime authentication and permissions are unchanged.
describe('reference header and sidebar UI', () => {
  const menus = [
    { mainMenuName: 'DASHBOARD', subMenuName: 'Configuration' },
    { mainMenuName: 'DASHBOARD', subMenuName: 'Department' },
    { mainMenuName: 'LICENSE', subMenuName: 'Denial' },
    { mainMenuName: 'LICENSE', subMenuName: 'QoS' },
    { mainMenuName: 'LICENSE MANAGER', subMenuName: 'Vendor' },
    { mainMenuName: 'LICENSE MANAGER', subMenuName: 'Feature View' },
    { mainMenuName: 'SOFTWARE', subMenuName: 'Actcad' },
    { mainMenuName: 'CUSTOM LICENSE', subMenuName: 'Software' },
    { mainMenuName: 'PLANNER PORTAL', subMenuName: 'Recharge' },
  ];
  let signOut: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    signOut = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: LoginService,
          useValue: {
            user: signal({
              userId: 'john',
              userName: 'John',
              department: 'Engineering',
              status: 'INACTIVE',
            }),
            menus: signal(menus),
            mainMenuNames: signal(['DASHBOARD', 'SOFTWARE', 'CUSTOM LICENSE']),
            signOut,
          },
        },
      ],
    });
  });

  function createHome() {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
    return fixture;
  }

  function click(element: HTMLElement, selector: string): void {
    const button = instance(element.querySelector(selector), HTMLElement);
    button.click();
  }

  it('shares report settings within a workspace and loads fresh defaults for a new workspace', async () => {
    const query = vi.fn(() =>
      of({
        status: 'PASS',
        message: [
          { _DESC: 'HOUR_START_USAGE', _VALUE: '10:00' },
          { _DESC: 'HOUR_END_USAGE', _VALUE: '17:00' },
        ],
      }),
    );
    TestBed.configureTestingModule({
      providers: [{ provide: ApiService, useValue: { getSetting: () => '', query } }],
    });
    const storage = TestBed.inject(BrowserStorage);
    const firstHome = createHome();
    const firstSettings = firstHome.debugElement.injector.get(ReportSettingsService);
    await Promise.all([firstSettings.load(), firstSettings.load()]);
    expect(query).toHaveBeenCalledOnce();

    firstHome.destroy();
    storage.remove(StorageKey.workingHourStart);
    try {
      const nextHome = createHome();
      await nextHome.debugElement.injector.get(ReportSettingsService).load();
      expect(query).toHaveBeenCalledTimes(2);
      expect(storage.get(StorageKey.workingHourStart)).toBe('10:00');
    } finally {
      storage.clearOnSignOut();
    }
  });

  it('does not save settings when the workspace closes before a received reply is applied', async () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ApiService,
          useValue: {
            getSetting: () => '',
            query: () => of({ status: 'PASS', message: [] }),
          },
        },
      ],
    });
    const storage = TestBed.inject(BrowserStorage);
    const storeSetting = vi.spyOn(storage, 'set');
    const home = createHome();
    const result = home.debugElement.injector.get(ReportSettingsService).load();
    home.destroy();

    await expect(result).rejects.toThrow('The report workspace was closed.');
    expect(storeSetting).not.toHaveBeenCalled();
  });

  it('renders the supplied header title, logo, avatar and module rail', () => {
    const fixture = createHome();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('.header-title')?.textContent).toBe('License Monitoring System');
    expect(element.querySelector('.logo-image')?.getAttribute('src')).toBe('company_logo.png');
    expect(element.querySelector('.avatar')?.textContent?.trim()).toBe('J');
    expect(element.querySelector('.avatar')?.getAttribute('aria-label')).toBe(
      'J, open user settings',
    );
    expect(element.querySelectorAll('app-sidebar .menu-item')).toHaveLength(3);
    expect(element.querySelector('app-sidebar button[aria-label="ADMIN"]')).toBeNull();
    expect(element.querySelector('.menu-item[aria-label="LICENSE MANAGER"]')).toBeNull();
    expect(element.querySelector('.menu-item[aria-label="SOFTWARE"]')).not.toBeNull();
    expect(element.querySelector('.menu-item[aria-label="CUSTOM LICENSE"]')).not.toBeNull();
  });

  it('opens, filters and selects only the permitted screens in a module', async () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ApiService,
          useValue: {
            getSetting: () => '',
            query: () => of({ status: 'PASS', message: [{ divn: 'Engineering', dept: 'Design' }] }),
            call: () => of({ status: 'PASS', message: [] }),
          },
        },
      ],
    });
    const fixture = createHome();
    const element: HTMLElement = fixture.nativeElement;
    click(element, 'button[aria-label="DASHBOARD"]');
    fixture.detectChanges();
    const input = instance(element.querySelector('.filter-input'), HTMLInputElement);
    input.value = 'department';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    expect(element.querySelectorAll('.action-chip')).toHaveLength(1);
    click(element, '.action-chip');
    await vi.waitFor(
      () => {
        fixture.detectChanges();
        expect(fixture.componentInstance.selectedMenu()?.subMenuName).toBe('Department');
        expect(element.querySelector('#sidebar-panel')).toBeNull();
        expect(element.querySelector('app-dashboard-license select')?.textContent ?? '').toContain(
          'Design',
        );
      },
      { timeout: 10000 },
    );
  }, 20000);

  it('shows an empty filter state and clears it when a module is reopened', () => {
    const fixture = createHome();
    const element: HTMLElement = fixture.nativeElement;
    click(element, 'button[aria-label="DASHBOARD"]');
    fixture.detectChanges();
    const input = instance(element.querySelector('.filter-input'), HTMLInputElement);
    input.value = 'not-a-report';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    expect(element.querySelector('.empty-message')?.textContent).toContain('No matching screens');
    click(element, '.close-btn');
    fixture.detectChanges();
    click(element, 'button[aria-label="DASHBOARD"]');
    fixture.detectChanges();
    expect(instance(element.querySelector('.filter-input'), HTMLInputElement).value).toBe('');
  });

  it('opens the selected Configuration detail from an aggregate cell', async () => {
    const call = vi.fn((sql: string) =>
      of({
        status: 'PASS',
        message: sql.includes('r_configuration_dashboard_detail(')
          ? [{ config: 'Engineering Tools', qty_i: 12, l_qty_i: 10, p_dp: 50, p_wp: 30 }]
          : [],
      }),
    );
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ApiService,
          useValue: {
            getSetting: () => '',
            query: () => of({ status: 'PASS', message: [] }),
            call,
          },
        },
      ],
    });
    TestBed.overrideComponent(LicenseSummary, {
      set: { imports: [], template: '<h1>{{ title() }}</h1>' },
    });
    const fixture = createHome();
    const element: HTMLElement = fixture.nativeElement;
    click(element, 'button[aria-label="DASHBOARD"]');
    fixture.detectChanges();
    click(element, '.action-chip');
    await vi.waitFor(
      () => {
        fixture.detectChanges();
        const grid = element.querySelector('app-dashboard-license app-data-grid');
        expect(call).toHaveBeenCalledWith("call esms_m.r_configuration_dashboard_detail('30');");
        expect(
          grid?.querySelector('.ag-header-cell[col-id="config"]')?.textContent ?? '',
        ).toContain('Configuration');
        expect(grid?.querySelector('.ag-cell[col-id="config"]')?.textContent ?? '').toContain(
          'Engineering Tools',
        );
      },
      { timeout: 4000 },
    );
    click(element, 'app-dashboard-license .ag-cell[col-id="config"]');
    // AG Grid delivers column click callbacks asynchronously outside Angular.
    await vi.waitFor(
      () => {
        fixture.detectChanges();
        expect(element.querySelector('app-license-summary h1')?.textContent ?? '').toContain(
          'Engineering Tools',
        );
        expect(call).toHaveBeenCalledWith(
          "call esms_m.r_configuration_dashboard_chart_30('Engineering Tools');",
        );
      },
      { timeout: 10000 },
    );
  }, 20000);

  it('closes on Escape and returns focus to the module button', () => {
    const fixture = createHome();
    document.body.appendChild(fixture.nativeElement);
    const button = instance(
      fixture.nativeElement.querySelector('button[aria-label="DASHBOARD"]'),
      HTMLButtonElement,
    );
    button.click();
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#sidebar-panel')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('hides the sidebar with the header control without changing selected permissions', () => {
    const fixture = createHome();
    click(fixture.nativeElement, 'button[aria-label="Toggle sidebar"]');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-sidebar')).toBeNull();
    expect(fixture.componentInstance.loginService.menus()).toEqual(menus);
  });

  it('opens the profile and closes it on outside click', () => {
    const fixture = createHome();
    click(fixture.nativeElement, 'button.avatar');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#user-settings')).not.toBeNull();
    expect(fixture.nativeElement.querySelectorAll('#user-settings button')).toHaveLength(4);
    document.body.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#user-settings')).toBeNull();
  });

  it('keeps unimplemented profile actions explicit and logout uses the existing clear-session flow', () => {
    const fixture = createHome();
    click(fixture.nativeElement, 'button.avatar');
    fixture.detectChanges();
    const buttons = Array.from(fixture.nativeElement.querySelectorAll('#user-settings button')).map(
      (button) => instance(button, HTMLButtonElement),
    );
    buttons.find((button) => button.textContent?.includes('My Feature'))?.click();
    fixture.detectChanges();
    expect(fixture.componentInstance.notice()).toContain('not available');
    click(fixture.nativeElement, 'button.avatar');
    fixture.detectChanges();
    const profileButtons = Array.from(
      fixture.nativeElement.querySelectorAll('#user-settings button'),
    ).map((button) => instance(button, HTMLButtonElement));
    const logout = instance(
      profileButtons.find((button) => {
        return button.textContent?.trim() === 'Logout';
      }),
      HTMLButtonElement,
    );
    logout.click();
    expect(signOut).toHaveBeenCalledOnce();
  });

  it('only enables letter shortcuts supported by License Manager permissions', async () => {
    const fixture = createHome();
    const element: HTMLElement = fixture.nativeElement;
    expect(
      instance(element.querySelector('.menu-textitem[aria-label="Vendor"]'), HTMLButtonElement)
        .disabled,
    ).toBe(false);
    expect(element.querySelector('.menu-textitem[aria-label="Bentley"]')).toBeNull();
    expect(
      element.querySelector('.menu-textitem[aria-label="Feature View"]')?.textContent?.trim(),
    ).toBe('FV');
    click(element, '.menu-textitem[aria-label="Vendor"]');
    await fixture.whenStable();
    expect(fixture.componentInstance.selectedMenu()?.subMenuName).toBe('Vendor');
  });

  it('opens and closes the same module with its sidebar button', () => {
    const fixture = createHome();
    const element: HTMLElement = fixture.nativeElement;
    const button = instance(
      element.querySelector('button[aria-label="DASHBOARD"]'),
      HTMLButtonElement,
    );
    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(element.querySelector('#sidebar-panel')).not.toBeNull();
    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(element.querySelector('#sidebar-panel')).toBeNull();
  });

  it('shows only available permitted reports in the searchable ESEC Menu', async () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ApiService,
          useValue: {
            getSetting: () => '',
            query: () => of({ status: 'PASS', message: [] }),
            call: () => of({ status: 'PASS', message: [] }),
          },
        },
      ],
    });
    const fixture = createHome();
    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelector('.menu-item[aria-label="LICENSE"]')).toBeNull();
    click(element, '.header-directory');
    click(element, '.header-directory');
    fixture.detectChanges();
    const directory = instance(element.querySelector('app-report-directory'), HTMLElement);
    expect(element.querySelectorAll('app-report-directory')).toHaveLength(1);
    expect(directory.textContent).toContain('Denial');
    expect(directory.textContent).not.toContain('PLANNER PORTAL');
    expect(directory.textContent).not.toContain('QoS');
    expect(directory.textContent).not.toContain('ADMIN');

    const modulePicker = instance(directory.querySelector('select'), HTMLSelectElement);
    modulePicker.value = 'DASHBOARD';
    modulePicker.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    expect(
      directory.querySelector('.directory-modules [aria-pressed="true"]')?.textContent?.trim(),
    ).toBe('DASHBOARD');
    expect(directory.querySelector('.directory-group h2')?.textContent).toBe('DASHBOARD');

    const filter = instance(directory.querySelector('input[type="search"]'), HTMLInputElement);
    filter.value = 'denial';
    filter.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    expect(directory.querySelector('[role="status"]')?.textContent).toBe('No matching reports.');
    click(directory, '.directory-empty button');
    fixture.detectChanges();
    expect(filter.value).toBe('');
    expect(modulePicker.value).toBe('');

    filter.value = 'qos';
    filter.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    expect(directory.querySelector('[role="status"]')?.textContent).toBe('No matching reports.');

    filter.value = 'denial';
    filter.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    expect(directory.querySelectorAll('.directory-group')).toHaveLength(1);
    click(directory, '.directory-group button');
    await vi.waitFor(
      () => {
        fixture.detectChanges();
        expect(fixture.componentInstance.selectedMenu()).toEqual({
          mainMenuName: 'LICENSE',
          subMenuName: 'Denial',
        });
      },
      { timeout: 10000 },
    );
  });

  it('closes the panel when clicking outside the sidebar', () => {
    const fixture = createHome();
    click(fixture.nativeElement, 'button[aria-label="DASHBOARD"]');
    fixture.detectChanges();
    click(fixture.nativeElement, 'main h1');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#sidebar-panel')).toBeNull();
  });

  it('restores the selected module highlight after hiding and showing the rail', async () => {
    const fixture = createHome();
    const element: HTMLElement = fixture.nativeElement;
    click(element, '.menu-textitem[aria-label="Vendor"]');
    await fixture.whenStable();
    fixture.detectChanges();
    click(element, 'button[aria-label="Toggle sidebar"]');
    fixture.detectChanges();
    click(element, 'button[aria-label="Toggle sidebar"]');
    fixture.detectChanges();
    const moduleButton = element.querySelector('.menu-textitem[aria-label="Vendor"]');
    expect(moduleButton?.classList.contains('selected')).toBe(true);
  });
});
