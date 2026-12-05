import type { ReportDescriptor } from '../../report-descriptor';

export const licenseAgentReport: ReportDescriptor = {
  menus: [{ mainMenuName: 'LICENSE', subMenuName: 'License and Agent Combined' }],
  load: () => import('./license-agent').then((m) => m.LicenseAgent),
};
