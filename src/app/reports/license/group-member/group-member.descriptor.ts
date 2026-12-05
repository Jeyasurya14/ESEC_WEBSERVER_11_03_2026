import type { ReportDescriptor } from '../../report-descriptor';

export const groupMemberReport: ReportDescriptor = {
  menus: [{ mainMenuName: 'LICENSE', subMenuName: 'Group Member' }],
  load: () => import('./group-member').then((m) => m.GroupMember),
};
