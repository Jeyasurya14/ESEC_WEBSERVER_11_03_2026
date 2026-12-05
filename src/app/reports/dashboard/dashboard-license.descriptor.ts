import type { ReportDescriptor } from '../report-descriptor';

export const dashboardLicense: ReportDescriptor = {
  menus: [
    { mainMenuName: 'DASHBOARD', subMenuName: 'Configuration' },
    { mainMenuName: 'DASHBOARD', subMenuName: 'Division' },
    { mainMenuName: 'DASHBOARD', subMenuName: 'Department' },
  ],
  load: () => import('./dashboard-license').then((m) => m.DashboardLicense),
};
