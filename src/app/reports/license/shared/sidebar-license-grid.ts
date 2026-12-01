import type { UsageOption } from '../../../shared/filters/option-filter';
import type { ReportFilters } from '../../../shared/filters/report-filters';
import type { ReportSettings } from '../../../shared/report-state/report-settings.service';
import type { LicenseActionId } from '../bottom-reports/license-actions';
import { visibleRows, type OrganizationTile } from '../organization/organization.data';
import { groupedTiles, licenseReportIdentity, type LicenseScope } from './grouped-reports';
import type { SidebarLicenseRow } from './sidebar-license-columns';

export const PERSONAL_LICENSE_ACTIONS: readonly LicenseActionId[] = [
  'summary',
  'utilization',
  'heatmap',
  'date',
  'hours',
  'usage',
  'utilizationHours',
  'checkoutUser',
  'checkoutCount',
  'longDuration',
  'denial',
  'borrow',
  'division',
  'department',
  'reservation',
  'assetInfo',
  'debugData',
];

export function sidebarLicenseRows(
  rows: SidebarLicenseRow[],
  filters: ReportFilters,
  settings: ReportSettings,
): SidebarLicenseRow[] {
  return visibleRows(
    rows,
    {
      serverStatus: filters.serverStatus(),
      notExpired: filters.notExpired(),
      option: filters.option(),
      bands: filters.bands(),
    },
    settings,
    new Date(),
  );
}

export function sidebarLicenseTile(
  row: SidebarLicenseRow,
  scope: LicenseScope,
  option: UsageOption,
): OrganizationTile | null {
  if (licenseReportIdentity(row, scope).some((key) => !key?.trim())) return null;
  return groupedTiles([row], option, scope)[0];
}
