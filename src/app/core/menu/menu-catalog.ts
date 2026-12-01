import type { MenuDefinition, UserMenu } from '../models';

// These modules have standard company menu keys even when a bundled catalog omits them.
export const OPTIONAL_MENU_DEFINITIONS: readonly MenuDefinition[] = [
  { RT_M_REF_NO: 0, RT_M_NAME: 'Cost', RT_M_LIST: 'Organization, Division, Department' },
  {
    RT_M_REF_NO: 0,
    RT_M_NAME: 'Billing',
    RT_M_LIST: 'License, Division, Department, Group, Users, Summary',
  },
];

const MY_REPORT_SCREENS = new Map([
  ['sw_svr', ['Server', 'Report Type 1']],
  ['sw_usage', ['Usage']],
  ['sw_ftr', ['Feature']],
  ['sw_divn', ['Division']],
  ['sw_dept', ['Department']],
  ['sw_grp', ['Group']],
  ['sw_agent_win', ['Agent (Windows)']],
  ['sw_process', ['Process']],
  ['sw_con', ['Consolidated Software Summary']],
]);

export interface MyReportMenuRow {
  rtype?: string | null;
  rcount?: string | number | null;
}

export function myReportMenus(rows: readonly MyReportMenuRow[]): UserMenu[] {
  const counts = new Map(rows.map((row) => [row.rtype?.toLowerCase(), Number(row.rcount)]));
  const menus: UserMenu[] = [];
  for (const [type, screens] of MY_REPORT_SCREENS) {
    if ((counts.get(type) ?? 0) > 0) {
      menus.push(...screens.map((subMenuName) => ({ mainMenuName: 'MY REPORTS', subMenuName })));
    }
  }
  return menus;
}
