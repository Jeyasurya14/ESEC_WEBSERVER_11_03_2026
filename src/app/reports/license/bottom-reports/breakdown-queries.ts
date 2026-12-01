import { sqlString } from '../../../core/api/api.service';
import { ReportRange } from '../../../shared/filters/range-filter';
import { OrganizationRow } from '../organization/organization.data';
import { LicenseScope } from '../shared/grouped-reports';

/** Company breakdown procedures omit _grid before their calendar-range suffixes. */
export function organizationBreakdownCall(
  scope: LicenseScope,
  row: OrganizationRow,
  range: ReportRange,
): string {
  const reportGroup = scope === 'organization' ? 'group' : scope;
  return breakdownCall(`organization_groups_${reportGroup}`, [row.server, row.lic], range);
}

export function divisionDepartmentCall(row: OrganizationRow, range: ReportRange): string {
  if (!row.divn) return '';
  return breakdownCall('division_groups_department', [row.server, row.lic, row.divn], range);
}

function breakdownCall(procedure: string, identity: string[], range: ReportRange): string {
  let suffix: string;
  let values: string[];
  switch (range.kind) {
    case 'days':
      suffix = '_grid';
      values = [range.days];
      break;
    case 'month':
      suffix = '_month_year';
      values = [String(range.month), String(range.year)];
      break;
    case 'quarter':
      suffix = '_qtr_year';
      values = [String(range.quarter), String(range.year)];
      break;
    case 'year':
      suffix = '_year';
      values = [String(range.year)];
      break;
  }
  return `call esms_m.r_${procedure}${suffix}(${[...identity, ...values].map(sqlString).join(',')});`;
}
