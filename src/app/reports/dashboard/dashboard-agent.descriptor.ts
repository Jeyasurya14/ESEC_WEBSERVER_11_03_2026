import type { ReportDescriptor } from '../report-descriptor';

export const dashboardAgent: ReportDescriptor = {
  menus: [
    { mainMenuName: 'DASHBOARD', subMenuName: 'Agent (Linux)' },
    { mainMenuName: 'DASHBOARD', subMenuName: 'Agent (Windows)' },
  ],
  load: () => import('./dashboard-agent').then((m) => m.DashboardAgent),
};
