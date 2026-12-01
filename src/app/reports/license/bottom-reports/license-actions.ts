import { literal } from '../../../core/utils/data';
import { ReportAction } from '../../../shared/report-action-bar/report-action-bar';
import { ReportSettings } from '../../../shared/report-state/report-settings.service';
import { LicenseScope } from '../shared/grouped-reports';
import type { DetailView } from './detail/detail-queries';
import type { GroupReportView } from './group-details/group-queries';

const LABELS = literal({
  summary: 'Summary',
  utilization: 'Utilization',
  history: 'History',
  qos: 'QOS',
  heatmap: 'Heatmap',
  month: 'Month',
  date: 'Date',
  hours: 'Hours',
  usage: 'Usage',
  utilizationHours: 'Utilization and Hours',
  checkoutUser: 'Checkout User',
  checkoutCount: 'Checkout Count',
  longDuration: 'Long Duration',
  denial: 'Denial',
  borrow: 'Borrow',
  division: 'Division',
  department: 'Department',
  reservation: 'Reservation',
  assetInfo: 'Asset Info',
  debugData: 'Debug Data',
  bundle: 'Bundle',
  member: 'Member',
  compare: 'Compare',
  user: 'User',
  percentile: 'Percentile',
});

export type LicenseActionId = keyof typeof LABELS;

export const CONFIGURATION_ACTIONS = literal([
  'summary',
  'utilization',
  'heatmap',
  'compare',
  'user',
  'month',
  'percentile',
  'usage',
  'utilizationHours',
  'checkoutUser',
  'longDuration',
  'denial',
  'borrow',
]);

type OrganizationAction =
  DetailView | 'summary' | 'division' | 'department' | 'reservation' | 'bundle';
type ScopedAction = GroupReportView | 'summary' | 'utilization' | 'heatmap';

const SCOPED_START = literal(['summary', 'utilization', 'heatmap']);
const USAGE_ACTIONS = literal([
  'hours',
  'usage',
  'utilizationHours',
  'checkoutUser',
  'checkoutCount',
  'longDuration',
  'denial',
  'borrow',
]);

export const LICENSE_ACTIONS: {
  readonly organization: readonly OrganizationAction[];
  readonly division: readonly ScopedAction[];
  readonly department: readonly ScopedAction[];
  readonly group: readonly ScopedAction[];
} = {
  organization: [
    'summary',
    'utilization',
    'history',
    'qos',
    'heatmap',
    'month',
    'date',
    ...USAGE_ACTIONS,
    'division',
    'department',
    'reservation',
    'assetInfo',
    'debugData',
    'bundle',
  ],
  division: [...SCOPED_START, ...USAGE_ACTIONS, 'department'],
  department: [...SCOPED_START, ...USAGE_ACTIONS],
  group: [...SCOPED_START, 'date', 'member', ...USAGE_ACTIONS],
};

export function licenseActions(
  scope: LicenseScope,
  settings: Pick<ReportSettings, 'divisionLabel' | 'departmentLabel'>,
  rowCount: number,
  allowed: readonly LicenseActionId[] = LICENSE_ACTIONS[scope],
): readonly ReportAction<LicenseActionId>[] {
  const customLabels: Partial<Record<LicenseActionId, string>> = {
    division: settings.divisionLabel,
    department: settings.departmentLabel,
  };
  return allowed.map((id) => ({
    id,
    label: customLabels[id] || LABELS[id],
    disabled: id === 'bundle' && rowCount === 0,
  }));
}
