import type { ReportDescriptor } from '../../report-descriptor';

export const featureGroupsReport: ReportDescriptor = {
  menus: [{ mainMenuName: 'LICENSE', subMenuName: 'My Feature' }],
  load: () => import('./feature-groups').then((m) => m.FeatureGroups),
};
