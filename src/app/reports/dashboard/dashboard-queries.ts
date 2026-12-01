import { sqlString } from '../../core/api/api.service';
import { rangeCall, type ReportRange } from '../../shared/filters/range-filter';
import { parseDate } from '../../shared/utils/dates';

export type DashboardScope = 'division' | 'department';
const BUILT_IN_GROUPS = new Map([
  ['All Feature', 'all'],
  ['Primary Feature', 'pri'],
]);

export function dashboardConfigurationCall(range: ReportRange): string {
  return rangeCall('esms_m.r_configuration_dashboard_detail', range, [], []);
}

export function dashboardScopeCall(
  scope: DashboardScope,
  userId: string,
  month: string,
  selection: string,
  featureGroup: string,
): string | null {
  const date = parseDate(`${month}-01`);
  if (!date || !userId || !selection) return null;
  const args = [
    userId,
    String(date.getMonth() + 1),
    String(date.getFullYear()),
    selection,
    BUILT_IN_GROUPS.get(featureGroup) ?? featureGroup,
  ];
  return `call esms_m.r_dashboard_${scope}(${args.map(sqlString).join(',')});`;
}
