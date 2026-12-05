import type { ReportDescriptor } from '../../report-descriptor';

export const organizationComparisonReport: ReportDescriptor = {
  menus: [{ mainMenuName: 'LICENSE', subMenuName: 'Organization By Year Month' }],
  load: () => import('./organization-comparison').then((m) => m.OrganizationComparison),
};
