import type { ReportDescriptor } from '../../report-descriptor';

export const borrowReport: ReportDescriptor = {
  menus: [{ mainMenuName: 'LICENSE', subMenuName: 'Borrow' }],
  load: () => import('./borrow').then((m) => m.Borrow),
};
