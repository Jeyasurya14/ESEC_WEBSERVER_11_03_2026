import { ChangeDetectionStrategy, Component, Type, input } from '@angular/core';
import { UserMenu } from '../core/models';
import { ReportDescriptor, buildReportRegistry } from './report-descriptor';
import { myLicenseReport } from './my-reports/my-license-report.descriptor';
import { dashboardLicense } from './dashboard/dashboard-license.descriptor';
import { dashboardAgent } from './dashboard/dashboard-agent.descriptor';
import { organizationReport } from './license/organization/organization.descriptor';
import { divisionReport } from './license/division/division.descriptor';
import { departmentReport } from './license/department/department.descriptor';
import { groupReport } from './license/group/group.descriptor';
import { organizationWeekReport } from './license/organization-week/organization-week.descriptor';
import { organizationComparisonReport } from './license/organization-comparison/organization-comparison.descriptor';
import { featureGroupsReport } from './license/feature-groups/feature-groups.descriptor';
import { customReportReport } from './license/custom-report/custom-report.descriptor';
import { denialReport } from './license/denial/denial.descriptor';
import { borrowReport } from './license/borrow/borrow.descriptor';
import { usageReport } from './license/usage/usage.descriptor';
import { userReport } from './license/user/user.descriptor';
import { computerReport } from './license/computer/computer.descriptor';
import { groupMemberReport } from './license/group-member/group-member.descriptor';
import { licenseAgentReport } from './license/license-agent/license-agent.descriptor';
import { debugDataReport } from './license/debug-data/debug-data.descriptor';

@Component({
  selector: 'app-report-placeholder',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: block; padding: 16px; }',
  template: `
    <h1>{{ menu().mainMenuName }} / {{ menu().subMenuName }}</h1>
    <p>This report page has not been migrated to Angular 21 yet.</p>
  `,
})
export class ReportPlaceholderComponent {
  readonly menu = input.required<UserMenu>();
}

const ALL_REPORT_DESCRIPTORS: readonly ReportDescriptor[] = [
  myLicenseReport,
  dashboardLicense,
  dashboardAgent,
  organizationReport,
  divisionReport,
  departmentReport,
  groupReport,
  organizationWeekReport,
  organizationComparisonReport,
  featureGroupsReport,
  customReportReport,
  denialReport,
  borrowReport,
  usageReport,
  userReport,
  computerReport,
  groupMemberReport,
  licenseAgentReport,
  debugDataReport,
];

export const REPORT_LOADERS = buildReportRegistry(ALL_REPORT_DESCRIPTORS, []);

export function assertNoDuplicateReportKeys(reportEntries: ReadonlyArray<[string, unknown]>): void {
  const uniqueReportKeys = new Set(reportEntries.map(([reportKey]) => reportKey));
  if (uniqueReportKeys.size !== reportEntries.length) {
    throw new Error(
      'report-registry.ts registers the same report key twice - check REPORT_ENTRIES.',
    );
  }
}

const RELOADED_AFTER_LOAD_FAILURE = 'esec:reloaded-after-report-load-failure';

export function hasReport(menu: UserMenu): boolean {
  return REPORT_LOADERS.has(reportKey(menu));
}

export async function loadReport(menu: UserMenu): Promise<Type<unknown>> {
  const reportLoader = REPORT_LOADERS.get(reportKey(menu));
  if (!reportLoader) {
    return ReportPlaceholderComponent;
  }

  let component: Type<unknown>;
  try {
    component = await reportLoader();
  } catch (error) {
    reloadOnce();
    throw error;
  }

  try {
    sessionStorage.removeItem(RELOADED_AFTER_LOAD_FAILURE);
  } catch {
    // Browser storage is optional once the component has loaded.
  }
  return component;
}

function reportKey(menu: UserMenu): string {
  return `${menu.mainMenuName}/${menu.subMenuName}`;
}

function reloadOnce(): void {
  try {
    if (!sessionStorage.getItem(RELOADED_AFTER_LOAD_FAILURE)) {
      sessionStorage.setItem(RELOADED_AFTER_LOAD_FAILURE, 'true');
      window.location.reload();
    }
  } catch {
    // Without a saved marker a reload could repeat indefinitely.
  }
}
