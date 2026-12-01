import { sqlString } from '../../../../core/api/api.service';
import { OrganizationRow } from '../../organization/organization.data';
import { serverDate } from '../../shared/report-helpers';
import { licenseReportIdentity, type LicenseScope } from '../../shared/grouped-reports';

export type GroupReportView =
  | 'hours'
  | 'usage'
  | 'utilizationHours'
  | 'checkoutUser'
  | 'checkoutCount'
  | 'longDuration'
  | 'denial'
  | 'borrow'
  | 'department'
  | 'date'
  | 'member';
export interface GroupReportRequest {
  row: OrganizationRow;
  scope: Exclude<LicenseScope, 'organization'>;
  view: GroupReportView;
  start: string;
  end: string;
  startTime: string;
  endTime: string;
  workingHours: number;
  workingDays: boolean;
  granularity: 'date' | 'week' | 'month' | 'qtr' | 'year';
}

/** Procedure names and argument order mirror the source app's scoped reports. */
export function groupReportCall(request: GroupReportRequest): string {
  const { row, scope, view } = request;
  const identity = licenseReportIdentity(row, scope);
  const dates = [serverDate(request.start), serverDate(request.end)];
  const selection = [...identity, ...dates];
  const workingHours = String(request.workingHours);
  const monthly = request.granularity === 'month';
  const holidayFlag = request.workingDays ? 'N' : 'Y';
  const usageHolidayFlag = request.workingDays ? '' : 'Y';
  let procedure: string;
  let queryArgs: string[];
  switch (view) {
    case 'hours':
      procedure = `${scope}_usage_${monthly ? 'month' : 'date'}`;
      queryArgs = [...selection, workingHours];
      if (monthly) queryArgs.push(holidayFlag);
      break;
    case 'usage': {
      // Division and Department Usage aggregate all licenses within the selected scope.
      const usageIdentity =
        scope === 'group' ? identity : [row.server, 'All', ...identity.slice(2)];
      procedure = `${scope}_usage`;
      queryArgs = [...usageIdentity, ...dates, usageHolidayFlag];
      break;
    }
    case 'utilizationHours':
      procedure = `${scope}_usage_utilization_date_1`;
      queryArgs = [...selection, 'W', holidayFlag];
      break;
    case 'checkoutUser':
      procedure = `${scope}_users_checkout_list_date`;
      queryArgs = selection;
      break;
    case 'checkoutCount':
      procedure = `${scope}_users_checkout_date`;
      queryArgs = [...selection, request.startTime, request.endTime];
      break;
    case 'longDuration':
      procedure = `${scope}_users_checkout_list_duration`;
      queryArgs = [...selection, workingHours];
      break;
    case 'denial':
      procedure = `${scope}_users_denial_users`;
      queryArgs = selection;
      break;
    case 'borrow':
      procedure = `${scope}_users_borrow`;
      queryArgs = selection;
      break;
    case 'department':
      procedure = 'division_groups_department_grid';
      queryArgs = [...identity, '30'];
      break;
    case 'date':
      procedure = 'group_date';
      queryArgs = selection;
      break;
    case 'member':
      procedure = 'group_member_usage';
      queryArgs = [...selection, workingHours];
      break;
  }
  return `call esms_m.r_${procedure}(${queryArgs.map(sqlString).join(',')});`;
}
