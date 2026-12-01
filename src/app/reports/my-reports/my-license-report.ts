import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { ExpiryFilter } from '../../shared/filters/expiry-filter';
import type { ReportRange } from '../../shared/filters/range-filter';
import { ReportFilters } from '../../shared/filters/report-filters';
import { ServerStatusFilter } from '../../shared/filters/server-status-filter';
import { UsageBandFilter } from '../../shared/filters/usage-band-filter';
import { REPORT_COLUMN_VISIBILITY_DEFAULTS } from '../../shared/grid/column-visibility';
import { FILTERED_GRID_REPORT_IMPORTS, FilteredGridReport } from '../../shared/grid/grid-report';
import { ReportData, type ReportQuery } from '../../shared/report-state/report-data';
import { DEFAULT_REPORT_SETTINGS } from '../../shared/report-state/report-settings.service';
import { LicenseDrilldown } from '../license/bottom-reports/license-drilldown';
import { prepareRows, type OrganizationTile } from '../license/organization/organization.data';
import { reportScope } from '../license/shared/grouped-reports';
import {
  sidebarLicenseColumns,
  type SidebarLicenseRow,
} from '../license/shared/sidebar-license-columns';
import {
  PERSONAL_LICENSE_ACTIONS,
  sidebarLicenseRows,
  sidebarLicenseTile,
} from '../license/shared/sidebar-license-grid';
import { myLicenseReportCall } from './my-license-queries';

@Component({
  selector: 'app-my-license-report',
  imports: [
    ...FILTERED_GRID_REPORT_IMPORTS,
    ExpiryFilter,
    LicenseDrilldown,
    ServerStatusFilter,
    UsageBandFilter,
  ],
  templateUrl: './my-license-report.html',
  styleUrl: '../../shared/grid/grid-report.scss',
  host: { class: 'report-page report-fill' },
  providers: [
    ReportFilters,
    ReportData,
    { provide: REPORT_COLUMN_VISIBILITY_DEFAULTS, useValue: {} },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyLicenseReport extends FilteredGridReport<SidebarLicenseRow> {
  protected readonly label = 'My Reports';
  protected readonly scope = computed(() => reportScope(this.menu().subMenuName));
  protected readonly licenseActions = PERSONAL_LICENSE_ACTIONS;
  protected readonly activeTile = signal<OrganizationTile | null>(null);
  protected readonly rows = computed(() => {
    const settings = this.filters.settings();
    return settings ? sidebarLicenseRows(this.reportData.rows(), this.filters, settings) : [];
  });
  private readonly columnDefs = computed(() =>
    sidebarLicenseColumns(
      { kind: 'personal', scope: this.scope() },
      this.filters.settings() ?? DEFAULT_REPORT_SETTINGS,
      (row) => {
        if (!this.reportData.loading()) {
          this.activeTile.set(sidebarLicenseTile(row, this.scope(), this.filters.option()));
        }
      },
    ),
  );

  protected get columns() {
    return this.columnDefs();
  }

  protected readonly call = (userId: string, range: ReportRange, featureGroup: string) =>
    myLicenseReportCall(this.menu().subMenuName, userId, range, featureGroup) ?? '';

  protected override query(): ReportQuery<SidebarLicenseRow> | undefined {
    const request = super.query();
    if (request?.kind !== 'load') return request;
    if (!request.sql) return { kind: 'idle' };

    const scope = this.scope();
    if (scope === 'division' || scope === 'department') return request;
    const hours = this.filters.settings()?.workingHoursPerDay ?? 24;
    return {
      ...request,
      transform: (rows) => prepareRows(rows, hours),
    };
  }
}
