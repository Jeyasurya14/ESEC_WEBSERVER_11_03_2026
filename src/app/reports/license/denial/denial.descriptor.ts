import type { ReportDescriptor } from '../../report-descriptor';

export const denialReport: ReportDescriptor = {
  menus: [{ mainMenuName: 'LICENSE', subMenuName: 'Denial' }],
  load: () => import('./denial').then((m) => m.Denial),
};
