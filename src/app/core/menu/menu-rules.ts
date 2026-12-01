import { MenuDefinition, UserMenu } from '../models';

export function resolvePermittedMenus(
  catalog: readonly MenuDefinition[],
  permissionList: string,
): UserMenu[] {
  const permittedKeys = new Set(permissionList.split(','));
  const permitted: UserMenu[] = [];
  const seen = new Set<string>();

  for (const menu of catalog) {
    const mainMenuName = menu.RT_M_NAME.trim().toUpperCase();

    for (const screenName of menu.RT_M_LIST.split(',')) {
      const subMenuName = screenName.trim();
      const permissionKey = `${mainMenuName}_${subMenuName.toUpperCase()}`;

      if (subMenuName !== '' && permittedKeys.has(permissionKey) && !seen.has(permissionKey)) {
        seen.add(permissionKey);
        permitted.push({ mainMenuName, subMenuName });
      }
    }
  }
  return permitted;
}

const ADMIN_SCREENS = [
  'Access Control',
  'User',
  'License',
  'Department Summary 1',
  'Teamcenter',
  'Cloud',
  'Agent',
  'Agent Install',
  'Cluster',
  'Multi Site',
  'Software Inventory',
  'Software Register',
  'Software Register 1',
  'Software Register 2',
  'Software Register 3',
  'Software Register 4',
  'Holiday',
  'HoneyWell',
  'ESEC Preferences',
  'Software Harvest',
  'Software Compliance',
  'Data Process',
  'Software Register 1 Cost',
  'Spend',
];

const INFO_SCREENS = ['Esec Query', 'Training Material', 'About'];

export function adminMenus(): UserMenu[] {
  return [
    ...ADMIN_SCREENS.map((subMenuName) => ({ mainMenuName: 'ADMIN', subMenuName })),
    ...INFO_SCREENS.map((subMenuName) => ({ mainMenuName: 'ESEC INFO', subMenuName })),
  ];
}

const MENUS_WITHOUT_SIDEBAR_ICON = new Set([
  'LICENSE MANAGER',
  'PLANNER PORTAL',
  'PROJECT PORTAL',
  'SOFTWARE RESERVATION',
]);

const COMPANY_MODULE_ORDER = [
  'SOFTWARE DASHBOARD',
  'DASHBOARD',
  'COST',
  'BILLING',
  'MY REPORTS',
  'LICENSE',
  'CLOUD',
  'APPLICATION',
  'ADDON LICENSE',
  'LICENSE LOGS',
  'PROCESS',
  'ASSET',
  'COMPLIANCE',
  'HPC',
  'MULTI SITE',
  'SOFTWARE REGISTER',
  'CONCURRENT',
  'SOFTWARE',
  'SPEND',
  'ESEC INFO',
  'CUSTOM LICENSE',
];

export function sidebarMenuNames(menus: readonly UserMenu[]): string[] {
  const menuNames = new Set<string>();

  for (const { mainMenuName } of menus) {
    const hasNoSidebarIcon = MENUS_WITHOUT_SIDEBAR_ICON.has(mainMenuName);
    if (!hasNoSidebarIcon) {
      menuNames.add(mainMenuName);
    }
  }

  const includesAdminMenu = menuNames.delete('ADMIN');
  const ordered = COMPANY_MODULE_ORDER.filter((menuName) => menuNames.delete(menuName));
  if (includesAdminMenu) return [...ordered, ...menuNames, 'ADMIN'];
  return [...ordered, ...menuNames];
}
