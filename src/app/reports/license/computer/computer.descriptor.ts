import type { ReportDescriptor } from '../../report-descriptor';

export const computerReport: ReportDescriptor = {
  menus: [{ mainMenuName: 'LICENSE', subMenuName: 'Computer' }],
  load: () => import('./computer').then((m) => m.Computer),
};
