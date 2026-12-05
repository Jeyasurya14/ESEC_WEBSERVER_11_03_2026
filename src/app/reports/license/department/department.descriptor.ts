import type { ReportDescriptor } from '../../report-descriptor';

export const departmentReport: ReportDescriptor = {
  menus: [{ mainMenuName: 'LICENSE', subMenuName: 'Department' }],
  load: () => import('./department').then((m) => m.Department),
};
