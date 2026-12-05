import type { ReportDescriptor } from '../report-descriptor';

export const myLicenseReport: ReportDescriptor = {
  menus: [
    { mainMenuName: 'MY REPORTS', subMenuName: 'Server' },
    { mainMenuName: 'MY REPORTS', subMenuName: 'Feature' },
    { mainMenuName: 'MY REPORTS', subMenuName: 'Division' },
    { mainMenuName: 'MY REPORTS', subMenuName: 'Department' },
    { mainMenuName: 'MY REPORTS', subMenuName: 'Group' },
  ],
  load: () => import('./my-license-report').then((m) => m.MyLicenseReport),
};
