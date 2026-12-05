import type { ReportDescriptor } from '../../report-descriptor';

export const groupReport: ReportDescriptor = {
  menus: [{ mainMenuName: 'LICENSE', subMenuName: 'Group' }],
  load: () => import('./group').then((m) => m.Group),
};
