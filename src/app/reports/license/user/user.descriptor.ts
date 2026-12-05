import type { ReportDescriptor } from '../../report-descriptor';

export const userReport: ReportDescriptor = {
  menus: [{ mainMenuName: 'LICENSE', subMenuName: 'User' }],
  load: () => import('./user').then((m) => m.User),
};
