import type { ReportDescriptor } from '../../report-descriptor';

export const debugDataReport: ReportDescriptor = {
  menus: [{ mainMenuName: 'LICENSE', subMenuName: 'Debug Data' }],
  load: () => import('./debug-data').then((m) => m.DebugData),
};
