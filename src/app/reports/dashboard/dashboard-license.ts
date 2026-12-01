import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  PendingTasks,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ApiService } from '../../core/api/api.service';
import type { UserMenu } from '../../core/models';
import { CheckFilter } from '../../shared/filters/check-filter';
import { ExpiryFilter } from '../../shared/filters/expiry-filter';
import { FeatureGroupFilter } from '../../shared/filters/feature-group-filter';
import { OptionFilter, percentField } from '../../shared/filters/option-filter';
import { RangeFilter, type ReportRange } from '../../shared/filters/range-filter';
import { ReportFilters } from '../../shared/filters/report-filters';
import { SearchFilter } from '../../shared/filters/search-filter';
import { ServerStatusFilter } from '../../shared/filters/server-status-filter';
import { bandMatcher, UsageBandFilter } from '../../shared/filters/usage-band-filter';
import { REPORT_COLUMN_VISIBILITY_DEFAULTS } from '../../shared/grid/column-visibility';
import { DataGrid } from '../../shared/grid/data-grid';
import { ReportData } from '../../shared/report-state/report-data';
import { registerReportRefresh } from '../../shared/report-state/report-refresh';
import type { ReportControls } from '../../shared/report-state/report-controls';
import { formatSqlDate, parseDate } from '../../shared/utils/dates';
import { inputValue } from '../../shared/utils/input-value';
import { LicenseDrilldown } from '../license/bottom-reports/license-drilldown';
import { CONFIGURATION_ACTIONS } from '../license/bottom-reports/license-actions';
import {
  organizationTiles,
  prepareRows,
  type OrganizationTile,
} from '../license/organization/organization.data';
import {
  sidebarLicenseColumns,
  type SidebarLicenseRow,
} from '../license/shared/sidebar-license-columns';
import { sidebarLicenseRows, sidebarLicenseTile } from '../license/shared/sidebar-license-grid';
import {
  dashboardConfigurationCall,
  dashboardScopeCall,
  type DashboardScope,
} from './dashboard-queries';

const SCOPE_QUERY: Record<DashboardScope, string> = {
  division: 'SELECT divn FROM esms_m.la_orgs',
  department: 'SELECT divn, dept FROM esms_m.la_orgs',
};
interface ScopeRow {
  divn?: string | null;
  dept?: string | null;
}

@Component({
  selector: 'app-dashboard-license',
  imports: [
    CheckFilter,
    DataGrid,
    ExpiryFilter,
    FeatureGroupFilter,
    LicenseDrilldown,
    OptionFilter,
    RangeFilter,
    SearchFilter,
    ServerStatusFilter,
    UsageBandFilter,
  ],
  templateUrl: './dashboard-license.html',
  styleUrls: ['../license/shared/license-controls.scss', './dashboard-license.scss'],
  providers: [
    ReportFilters,
    ReportData,
    { provide: REPORT_COLUMN_VISIBILITY_DEFAULTS, useValue: {} },
  ],
  host: { class: 'report-page report-fill' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardLicense implements OnInit {
  readonly menu = input.required<UserMenu>();
  private readonly api = inject(ApiService);
  private readonly pending = inject(PendingTasks);
  protected readonly report = inject<ReportData<SidebarLicenseRow>>(ReportData);
  protected readonly filters = inject(ReportFilters);
  protected readonly inputValue = inputValue;

  protected readonly scope = computed<DashboardScope | null>(() => {
    const name = this.menu().subMenuName;
    if (name === 'Division') return 'division';
    if (name === 'Department') return 'department';
    return null;
  });
  protected readonly month = signal(formatSqlDate(new Date()).slice(0, 7));
  protected readonly selection = signal('');
  protected readonly scopeSearch = signal('');
  protected readonly rowCount = signal('');
  protected readonly configurationSearch = signal('');
  private readonly configurationNames = computed(() => {
    if (this.scope()) return [];
    const names = this.report.rows().flatMap(({ config }) => (config ? [config] : []));
    return [...new Set(names)].sort((first, second) => first.localeCompare(second));
  });
  protected readonly visibleConfigurations = computed(() => {
    const search = this.configurationSearch().trim().toLowerCase();
    return this.configurationNames().filter((name) => name.toLowerCase().includes(search));
  });
  protected readonly selectedConfigurations = computed(() => {
    const names = this.filters.configurations();
    return names ? new Set(names) : null;
  });
  protected readonly activeTile = signal<OrganizationTile | null>(null);
  protected readonly configurationActions = CONFIGURATION_ACTIONS;
  protected readonly reportRange = computed<ReportRange>(() => {
    const month = this.scope() ? parseDate(`${this.month()}-01`) : null;
    return month
      ? { kind: 'month', year: month.getFullYear(), month: month.getMonth() + 1 }
      : this.filters.range();
  });
  protected readonly scopeOptions = rxResource({
    params: () => {
      const scope = this.scope();
      return scope ? SCOPE_QUERY[scope] : undefined;
    },
    stream: ({ params }) =>
      this.api.query<ScopeRow[]>(params).pipe(
        map((response) => {
          if (response.status !== 'PASS' || !Array.isArray(response.message)) {
            throw new Error('Unable to load dashboard selections.');
          }
          return response.message;
        }),
      ),
    defaultValue: [],
  });
  protected readonly choices = computed(() => {
    const scope = this.scope();
    const names = new Set<string>();
    for (const row of this.scopeOptions.hasValue() ? this.scopeOptions.value() : []) {
      const value = scope === 'department' ? row.dept : row.divn;
      if (value) names.add(value);
    }
    const search = this.scopeSearch().trim().toLowerCase();
    const selection = this.selection();
    return [...names]
      .filter((name) => name === selection || name.toLowerCase().includes(search))
      .sort((first, second) => first.localeCompare(second));
  });
  protected readonly rows = computed(() => {
    const settings = this.filters.settings();
    if (!settings) return [];
    const rows = this.report.rows();
    if (!this.scope()) {
      // Configuration responses are aggregates without per-license status or expiry.
      const inBand = bandMatcher(this.filters.bands(), settings);
      const field = percentField(this.filters.option());
      const selected = this.selectedConfigurations();
      return rows.filter(
        (row) => inBand(row[field]) && (!selected || selected.has(row.config ?? '')),
      );
    }
    return sidebarLicenseRows(rows, this.filters, settings);
  });
  protected readonly columns = computed(() => {
    const settings = this.filters.settings();
    if (!settings) return [];
    const scope = this.scope();
    return sidebarLicenseColumns(
      scope ? { kind: 'dashboard', scope } : { kind: 'configuration' },
      settings,
      (row) => this.selectRow(row),
    );
  });

  constructor() {
    this.report.bind(() => {
      const settings = this.filters.settings();
      if (!settings) return undefined;
      const scope = this.scope();
      if (!scope) {
        return {
          kind: 'load',
          sql: dashboardConfigurationCall(this.filters.range()),
          transform: (rows) => prepareRows(rows, settings.workingHoursPerDay),
        };
      }
      const sql = dashboardScopeCall(
        scope,
        this.report.userId(),
        this.month(),
        this.selection(),
        this.filters.featureGroup(),
      );
      return sql ? { kind: 'load', sql } : { kind: 'idle' };
    });
    registerReportRefresh(
      this.report,
      () => this.refresh(),
      () => this.controls(),
    );
  }

  ngOnInit(): void {
    this.pending.run(() => this.start());
  }

  protected toggleConfiguration(name: string): void {
    const selected = this.filters.configurations() ?? this.configurationNames();
    this.filters.selectConfigurations(
      selected.includes(name) ? selected.filter((item) => item !== name) : [...selected, name],
    );
  }

  private selectRow(row: SidebarLicenseRow): void {
    const scope = this.scope();
    const option = this.filters.option();
    if (!scope) {
      if (!row.config?.trim()) return;
      const [tile] = organizationTiles([row], option);
      this.activeTile.set({ ...tile, title: row.config });
      return;
    }
    const selection = this.selection();
    if (!selection || this.report.loading()) return;
    const options = this.scopeOptions.hasValue() ? this.scopeOptions.value() : [];
    const division =
      scope === 'division' ? selection : options.find(({ dept }) => dept === selection)?.divn;
    const scopedRow = {
      ...row,
      divn: division ?? row.divn,
      dept: scope === 'department' ? selection : row.dept,
    };
    this.activeTile.set(sidebarLicenseTile(scopedRow, scope, option));
  }

  private async start(): Promise<void> {
    if (!(await this.filters.start())) this.report.fail(this.filters.error());
  }

  private refresh(): void {
    if (this.filters.settings()) this.report.refresh();
    else this.pending.run(() => this.start());
  }

  private controls(): ReportControls {
    if (this.scope()) return {};
    return { range: { value: this.filters.range, set: (range) => this.filters.range.set(range) } };
  }
}
