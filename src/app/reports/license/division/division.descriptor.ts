import type { ReportDescriptor } from '../../report-descriptor';

export const divisionReport: ReportDescriptor = {
  menus: [{ mainMenuName: 'LICENSE', subMenuName: 'Division' }],
  load: () => import('./division').then((m) => m.Division),
};
