import type { ReportDescriptor } from '../../report-descriptor';

export const organizationReport: ReportDescriptor = {
  menus: [{ mainMenuName: 'LICENSE', subMenuName: 'Organization' }],
  load: () => import('./organization').then((m) => m.Organization),
};
