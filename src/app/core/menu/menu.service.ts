import { apiRequest } from '../api/api-request';
import { Injectable, inject, DestroyRef } from '@angular/core';

import { LoginType, MenuDefinition, MenuPermissionRow, UserMenu } from '../models';
import { ApiService, sqlString } from '../api/api.service';
import { adminMenus, resolvePermittedMenus } from './menu-rules';
import { myReportMenus, type MyReportMenuRow, OPTIONAL_MENU_DEFINITIONS } from './menu-catalog';

@Injectable({ providedIn: 'root' })
export class MenuService {
  private readonly destroyRef = inject(DestroyRef);

  private readonly api = inject(ApiService);

  async loadMenu(loginType: LoginType, userId: string): Promise<UserMenu[]> {
    if (loginType === 'ADMIN') {
      return adminMenus();
    }

    const [menuCatalog, permissionList] = await Promise.all([
      this.loadCatalog(),
      this.loadPermissions(userId),
    ]);
    const permitted = resolvePermittedMenus(
      [...menuCatalog, ...OPTIONAL_MENU_DEFINITIONS],
      permissionList,
    );
    // The personal report procedure is the source of access for this module.
    return permitted.filter((menu) => menu.mainMenuName !== 'MY REPORTS');
  }

  async loadPersonalMenus(userId: string): Promise<UserMenu[]> {
    try {
      const result = await apiRequest(
        this.api.call<MyReportMenuRow[]>(`call esms_d.r_my_report_list(${sqlString(userId)});`),
        this.destroyRef,
      );
      return result?.status === 'PASS' && Array.isArray(result.message)
        ? myReportMenus(result.message)
        : [];
    } catch {
      // Optional on installations without My Reports. The main permission list still applies.
      return [];
    }
  }
  private async loadCatalog(): Promise<MenuDefinition[]> {
    const menuCatalog = this.api.isCentralized
      ? this.api.centralMenus
      : await this.api.loadAsset<MenuDefinition[]>('assets/menu.json');

    if (!Array.isArray(menuCatalog) || menuCatalog.length === 0) {
      throw new Error('Application menu configuration is missing.');
    }
    return menuCatalog;
  }

  private async loadPermissions(userId: string): Promise<string> {
    const permissionQuery = `SELECT RT_A_LIST FROM esms.cltx_user_rt_a WHERE RT_A_ID=${sqlString(userId)}`;
    const permissionResponse = await apiRequest(
      this.api.query<MenuPermissionRow[]>(permissionQuery),
      this.destroyRef,
    );

    if (permissionResponse?.status !== 'PASS' || !Array.isArray(permissionResponse.message)) {
      throw new Error('User details loaded, but menu permissions could not be loaded.');
    }
    return permissionResponse.message[0]?.RT_A_LIST ?? '';
  }
}
