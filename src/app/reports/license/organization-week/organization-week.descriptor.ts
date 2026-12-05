import type { ReportDescriptor } from '../../report-descriptor';

export const organizationWeekReport: ReportDescriptor = {
  menus: [{ mainMenuName: 'LICENSE', subMenuName: 'Organization By Week' }],
  load: () => import('./organization-week').then((m) => m.OrganizationWeek),
};
