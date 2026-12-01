import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiService } from '../api/api.service';
import { BrowserStorage, StorageKey } from '../storage/browser-storage.service';
import { LoginService } from './login.service';

// Only the server is faked; credential checks, profile and menu logic run for real.
describe('sign-in workflow and session state', () => {
  let loginService: LoginService;
  let permissions: string | null;
  let api: {
    isCentralized: boolean;
    getSetting: ReturnType<typeof vi.fn>;
    loadAsset: ReturnType<typeof vi.fn>;
    post: ReturnType<typeof vi.fn>;
    query: ReturnType<typeof vi.fn>;
    call: ReturnType<typeof vi.fn>;
  };

  const profile = [
    { _DESC: 'USER_ID', _VALUE: 'john' },
    { _DESC: 'USER_NAME', _VALUE: 'John' },
    { _DESC: 'USER_DEPT', _VALUE: 'Engineering' },
    { _DESC: 'USER_STATUS', _VALUE: 'INACTIVE' },
  ];
  const catalog = [
    { RT_M_REF_NO: 1, RT_M_NAME: 'Dashboard', RT_M_LIST: 'Configuration' },
    { RT_M_REF_NO: 2, RT_M_NAME: 'Admin', RT_M_LIST: 'User' },
    { RT_M_REF_NO: 3, RT_M_NAME: 'License Manager', RT_M_LIST: 'Bentley' },
  ];

  const post = () => api.post;
  const query = () => api.query;

  beforeEach(() => {
    localStorage.clear();
    permissions = 'DASHBOARD_CONFIGURATION';
    api = {
      isCentralized: false,
      getSetting: vi.fn().mockReturnValue('TRUE'),
      loadAsset: vi.fn().mockResolvedValue(catalog),
      post: vi.fn().mockReturnValue(of({ status: 'PASS', message: 1 })),
      call: vi.fn().mockReturnValue(of({ status: 'PASS', message: [] })),
      query: vi.fn().mockImplementation((sql: string) => {
        const message = sql.includes('cltx_user_rt_a') ? [{ RT_A_LIST: permissions }] : profile;
        return of({ status: 'PASS', message });
      }),
    };
    TestBed.configureTestingModule({ providers: [{ provide: ApiService, useValue: api }] });
    loginService = TestBed.inject(LoginService);
    loginService.setLicenseReady(true);
  });

  it('loads user and menus after both ESEC checks, ignoring USER_STATUS for access', async () => {
    expect(await loginService.signInUser('ESEC LOGIN', 'john', 'test-password')).toBe(true);
    expect(post()).toHaveBeenCalledTimes(2);
    expect(loginService.user()?.status).toBe('INACTIVE');
    expect(loginService.isAuthenticated()).toBe(true);
    expect(loginService.menus()).toEqual([
      { mainMenuName: 'DASHBOARD', subMenuName: 'Configuration' },
    ]);
  });

  it('hides License Manager from the rail and puts Admin last', async () => {
    permissions = 'ADMIN_USER,LICENSE MANAGER_BENTLEY,DASHBOARD_CONFIGURATION';
    await loginService.signInUser('ESEC LOGIN', 'john', 'password');

    expect(loginService.mainMenuNames()).toEqual(['DASHBOARD', 'ADMIN']);
    expect(loginService.menus()).toContainEqual({
      mainMenuName: 'LICENSE MANAGER',
      subMenuName: 'Bentley',
    });
  });

  it('does not request profile or menus after password failure', async () => {
    post()
      .mockReturnValueOnce(of({ status: 'PASS', message: 1 }))
      .mockReturnValueOnce(of({ status: 'PASS', message: 0 }));

    await expect(loginService.signInUser('ESEC LOGIN', 'john', 'wrong')).rejects.toThrow(
      'Invalid Password',
    );
    expect(query()).not.toHaveBeenCalled();
    expect(loginService.isAuthenticated()).toBe(false);
  });

  it('requires a licence check before making authentication requests', async () => {
    loginService.setLicenseReady(false);

    await expect(loginService.signInUser('ESEC LOGIN', 'john', 'password')).rejects.toThrow(
      'licence check',
    );
    expect(post()).not.toHaveBeenCalled();
  });

  it('does not restore a session when an earlier login finishes after sign-out', async () => {
    const credentials = new Subject<unknown>();
    post().mockReturnValueOnce(credentials);
    const pending = loginService.signInUser('ESEC LOGIN', 'john', 'password');
    loginService.signOut();
    credentials.next({ status: 'PASS', message: 1 });
    credentials.complete();
    expect(await pending).toBe(false);
    expect(query()).not.toHaveBeenCalled();
    expect(loginService.isAuthenticated()).toBe(false);
    expect(localStorage.getItem(StorageKey.userId)).toBeNull();
  });

  it('does not publish a partial session when permission loading fails', async () => {
    query().mockImplementation((sql: string) => {
      return of({ status: sql.includes('cltx_user_rt_a') ? 'FAIL' : 'PASS', message: profile });
    });

    await expect(loginService.signInUser('ESEC LOGIN', 'john', 'password')).rejects.toThrow(
      'menu permissions',
    );
    expect(loginService.user()).toBeNull();
    expect(loginService.menus()).toEqual([]);
  });

  it('does not continue when the user profile is missing', async () => {
    query().mockReturnValue(of({ status: 'PASS', message: [] }));

    await expect(loginService.signInUser('ESEC LOGIN', 'john', 'password')).rejects.toThrow(
      'no user profile',
    );
  });

  it('strips the domain prefix and escapes quotes before SQL', async () => {
    await loginService.signInUser('ESEC LOGIN', "COMPANY\\o'brien", 'password');

    expect(post()).toHaveBeenNthCalledWith(1, 'check_esec_user', { username: "o'brien" });
    expect(query().mock.calls[0][0]).toContain("USER_ID = 'o''brien'");
  });

  it('gives Admin the fixed admin menu without reading permissions', async () => {
    await loginService.signInUser('ADMIN', 'admin', 'password');

    expect(loginService.mainMenuNames()).toEqual(['ESEC INFO', 'ADMIN']);
    expect(query().mock.calls.some(([sql]) => String(sql).includes('cltx_user_rt_a'))).toBe(false);
    expect(api.call).not.toHaveBeenCalled();
  });

  it('adds configured Cost and Billing keys and only enables My Reports with positive counts', async () => {
    permissions = 'BILLING_SUMMARY,DASHBOARD_CONFIGURATION,COST_DIVISION,COST_UNKNOWN';
    api.call.mockReturnValue(
      of({
        status: 'PASS',
        message: [
          { rtype: 'SW_SVR', rcount: '2' },
          { rtype: 'sw_usage', rcount: 0 },
          { rtype: 'unknown', rcount: 10 },
        ],
      }),
    );
    await loginService.signInUser('ESEC LOGIN', 'john', 'password');

    expect(api.call).toHaveBeenCalledWith("call esms_d.r_my_report_list('john');");
    expect(loginService.mainMenuNames()).toEqual(['DASHBOARD', 'COST', 'BILLING', 'MY REPORTS']);
    expect(loginService.menus().filter((menu) => menu.mainMenuName === 'MY REPORTS')).toEqual([
      { mainMenuName: 'MY REPORTS', subMenuName: 'Server' },
      { mainMenuName: 'MY REPORTS', subMenuName: 'Report Type 1' },
    ]);
    expect(loginService.menus()).not.toContainEqual({
      mainMenuName: 'COST',
      subMenuName: 'Unknown',
    });
  });

  it('signs in while My Reports loads and ignores the response after sign-out', async () => {
    const personal = new Subject<unknown>();
    api.call.mockReturnValue(personal);
    expect(await loginService.signInUser('ESEC LOGIN', 'john', 'password')).toBe(true);
    expect(loginService.mainMenuNames()).toEqual(['DASHBOARD']);
    loginService.signOut();
    personal.next({ status: 'PASS', message: [{ rtype: 'sw_usage', rcount: 1 }] });
    personal.complete();
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    expect(loginService.menus()).toEqual([]);
  });

  it('allows an empty permission list without granting any menu', async () => {
    permissions = null;
    await loginService.signInUser('ESEC LOGIN', 'john', 'password');

    expect(loginService.isAuthenticated()).toBe(true);
    expect(loginService.menus()).toEqual([]);
  });

  it('clears the session when the licence is no longer ready', async () => {
    await loginService.signInUser('ESEC LOGIN', 'john', 'password');
    loginService.setLicenseReady(false);

    expect(loginService.user()).toBeNull();
    expect(loginService.menus()).toEqual([]);
  });

  it('surfaces a server rejection as the error message', async () => {
    post().mockReturnValue(of({ status: 'FAIL', message: 'Account locked' }));

    await expect(loginService.signInUser('ESEC LOGIN', 'john', 'password')).rejects.toThrow(
      'Account locked',
    );
  });

  describe('remembering the signed-in user', () => {
    const storage = () => TestBed.inject(BrowserStorage);

    it('remembers the user ID and login type after sign-in, never the password', async () => {
      await loginService.signInUser('ESEC LOGIN', 'COMPANY\\john', 'secret-password');

      expect(storage().getHidden(StorageKey.userId)).toBe('john');
      expect(storage().getHidden(StorageKey.loginType)).toBe('ESEC LOGIN');
      expect(JSON.stringify({ ...localStorage })).not.toContain('secret-password');
      expect(localStorage.getItem('loggedInPwd')).toBeNull();
    });

    it('restores the session after a reload without checking a password again', async () => {
      storage().setHidden(StorageKey.userId, 'john');
      storage().setHidden(StorageKey.loginType, 'ESEC LOGIN');
      loginService.clearSession();

      expect(await loginService.restoreSession()).toBe(true);
      expect(loginService.user()?.userId).toBe('john');
      expect(loginService.menus()).toEqual([
        { mainMenuName: 'DASHBOARD', subMenuName: 'Configuration' },
      ]);
      expect(post()).not.toHaveBeenCalled();
    });

    it('does nothing when no one is remembered or the stored type is unknown', async () => {
      expect(await loginService.restoreSession()).toBe(false);

      storage().setHidden(StorageKey.userId, 'john');
      storage().setHidden(StorageKey.loginType, 'SUPERUSER');
      expect(await loginService.restoreSession()).toBe(false);
      expect(loginService.isAuthenticated()).toBe(false);
    });

    it('forgets a remembered user whose profile no longer loads', async () => {
      storage().setHidden(StorageKey.userId, 'gone');
      storage().setHidden(StorageKey.loginType, 'ESEC LOGIN');
      query().mockReturnValue(of({ status: 'PASS', message: [] }));

      expect(await loginService.restoreSession()).toBe(false);
      expect(storage().get(StorageKey.userId)).toBeNull();
    });

    it('forgets everything on sign-out', async () => {
      await loginService.signInUser('ESEC LOGIN', 'john', 'password');
      loginService.signOut();

      expect(loginService.isAuthenticated()).toBe(false);
      expect(storage().get(StorageKey.userId)).toBeNull();
      expect(storage().get(StorageKey.loginType)).toBeNull();
    });
  });
});
