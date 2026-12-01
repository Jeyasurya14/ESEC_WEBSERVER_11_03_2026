import { hasKey } from '../../core/utils/data';
import { rangeCall, type ReportRange } from '../../shared/filters/range-filter';

const PROCEDURES = {
  Server: 'r_my_group_server_grid',
  Feature: 'r_my_group_lic_grid',
  Division: 'r_my_group_divn_grid',
  Department: 'r_my_group_dept_grid',
  Group: 'r_my_group_grp_grid',
};
const BUILT_IN_GROUPS = new Map([
  ['All Feature', 'all'],
  ['Primary Feature', 'pri'],
]);

export function myLicenseReportCall(
  screen: string,
  userId: string,
  range: ReportRange,
  featureGroup: string,
): string | null {
  if (!userId || !hasKey(PROCEDURES, screen)) return null;
  let procedure = PROCEDURES[screen];
  if (screen === 'Division' && (range.kind === 'month' || range.kind === 'quarter')) {
    procedure = 'r_my_group_divn';
  }
  return rangeCall(
    `esms_m.${procedure}`,
    range,
    [userId],
    [BUILT_IN_GROUPS.get(featureGroup) ?? featureGroup],
  );
}
