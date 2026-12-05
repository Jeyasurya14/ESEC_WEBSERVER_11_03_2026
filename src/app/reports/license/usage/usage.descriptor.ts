import type { ReportDescriptor } from '../../report-descriptor';

export const usageReport: ReportDescriptor = {
  menus: [{ mainMenuName: 'LICENSE', subMenuName: 'Usage' }],
  load: () => import('./usage').then((m) => m.Usage),
};
