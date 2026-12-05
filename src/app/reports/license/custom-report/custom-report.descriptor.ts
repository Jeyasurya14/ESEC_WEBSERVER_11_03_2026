import type { ReportDescriptor } from '../../report-descriptor';

export const customReportReport: ReportDescriptor = {
  menus: [{ mainMenuName: 'LICENSE', subMenuName: 'Report Type 1' }],
  load: () => import('./custom-report').then((m) => m.CustomReport),
};
