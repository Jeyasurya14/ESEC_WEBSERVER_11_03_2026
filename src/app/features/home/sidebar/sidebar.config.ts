export const MODULE_ICONS: Readonly<Record<string, string>> = {
  'SOFTWARE DASHBOARD': 'software-dashboard',
  DASHBOARD: 'dashboard',
  LICENSE: 'key',
  'LICENSE MANAGER': 'key',
  CLOUD: 'cloud',
  PROCESS: 'processor',
  ASSET: 'computer',
  'SOFTWARE REGISTER': 'register',
  COMPLIANCE: 'compliance',
  ADMIN: 'settings',
  'ESEC INFO': 'information',
  SPEND: 'money',
  SOFTWARE: 'applications',
  COST: 'money',
  BILLING: 'money',
  HPC: 'server',
  'MULTI SITE': 'network',
  'CUSTOM LICENSE': 'custom-license',
  'PLANNER PORTAL': 'planner',
  'SOFTWARE RESERVATION': 'reservation',
  CHATBOT: 'chatbot',
  'PROJECT PORTAL': 'project',
  'MY REPORTS': 'register',
  APPLICATION: 'applications',
  'ADDON LICENSE': 'key',
  'LICENSE LOGS': 'register',
  CONCURRENT: 'key',
  'EXCLUSIVE REPORT': 'register',
};

export const DEFAULT_MODULE_ICON = 'folder';

export const LICENSE_MANAGER_MENU = 'LICENSE MANAGER';

export interface LicenseManagerShortcut {
  letter: string;
  title: string;
  screen: string;
}

export const LICENSE_MANAGER_SHORTCUTS: readonly LicenseManagerShortcut[] = [
  { letter: 'V', title: 'Vendor', screen: 'Vendor' },
  { letter: 'F', title: 'Feature', screen: 'Feature' },
  { letter: 'FV', title: 'Feature View', screen: 'Feature View' },
  { letter: 'C', title: 'Checkout', screen: 'Checkout' },
  { letter: 'E', title: 'Expiry', screen: 'Expiry' },
  { letter: 'D', title: 'Denial', screen: 'Denial' },
  { letter: 'O', title: 'Opt File', screen: 'Opt' },
  { letter: 'L', title: 'Logs', screen: 'Logs' },
  { letter: 'S', title: 'Service', screen: 'Service' },
  { letter: 'B', title: 'Bentley', screen: 'Bentley' },
];

export const PANEL_HEIGHT_PX = 560;
export const PANEL_BOTTOM_GAP_PX = 8;
export const PANEL_HEADER_PX = 104;
export const PANEL_ROW_PX = 32;
