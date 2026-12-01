import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import type { UserMenu } from '../../core/models';
import { literal } from '../../core/utils/data';
import { SearchFilter } from '../../shared/filters/search-filter';
import { DataGrid } from '../../shared/grid/data-grid';
import { formatNumber, toNumber } from '../../shared/grid/columns';
import { ReportActionBar } from '../../shared/report-action-bar/report-action-bar';
import { combinedLastUpdated, ReportData } from '../../shared/report-state/report-data';
import { registerReportRefresh } from '../../shared/report-state/report-refresh';
import { inputValue, isOption } from '../../shared/utils/input-value';
import type { LicenseRecord } from '../license/shared/report-helpers';
import {
  agentInventoryColumns,
  agentInventoryFields,
  agentInventoryTabs,
} from './dashboard-agent-columns';
import {
  agentDetailFor,
  agentDetailSelection,
  filterAgentComputers,
  type AgentCollectionFilter,
} from './dashboard-agent-details';

const COLLECTION_FILTERS = literal(['all', '30', '60', 'custom']);

const SUMMARY_FIELDS = [
  { key: 'wksn_cnt', label: 'Computers' },
  { key: 'wksn_agent', label: 'ESEC Agents Running' },
  { key: 'wksn_client', label: 'ESEC Clients Running' },
  { key: 'env_cnt', label: 'Environment Variables' },
  { key: 'sw_cnt', label: 'Software' },
  { key: 'user_cnt', label: 'Users' },
];

@Component({
  selector: 'app-dashboard-agent',
  imports: [DataGrid, ReportActionBar, SearchFilter],
  templateUrl: './dashboard-agent.html',
  styleUrls: ['../license/shared/license-controls.scss', './dashboard-agent.scss'],
  host: { class: 'report-page report-fill' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardAgent {
  readonly menu = input.required<UserMenu>();
  protected readonly summary = new ReportData<LicenseRecord>();
  protected readonly inventory = new ReportData<LicenseRecord>();
  protected readonly detail = new ReportData<LicenseRecord>();
  private readonly linux = computed(() => this.menu().subMenuName === 'Agent (Linux)');
  protected readonly inventoryTabs = computed(() => agentInventoryTabs(this.linux()));
  private readonly selection = signal('');
  protected readonly selectedTab = computed(() => {
    const tabs = this.inventoryTabs();
    return tabs.find((tab) => tab.id === this.selection()) ?? tabs[0];
  });
  protected readonly search = signal('');
  protected readonly detailSearch = signal('');
  protected readonly collectionFilter = signal<AgentCollectionFilter>('all');
  protected readonly collectionDate = signal('');
  protected readonly inputValue = inputValue;
  protected readonly computerTab = computed(() => this.selectedTab().label === 'Computer');
  protected readonly rows = computed(() => {
    const rows = this.inventory.rows();
    return this.computerTab()
      ? filterAgentComputers(rows, this.collectionFilter(), this.collectionDate())
      : rows;
  });
  protected readonly detailSelection = signal<ReturnType<typeof agentDetailSelection>>(null);
  protected readonly columns = computed(() => {
    const tab = this.selectedTab();
    const detail = agentDetailFor(tab);
    return agentInventoryColumns(
      tab,
      detail
        ? (row) => {
            this.detailSelection.set(agentDetailSelection(detail, row));
            this.detailSearch.set('');
          }
        : undefined,
    );
  });
  protected readonly detailColumns = computed(() => {
    const selection = this.detailSelection();
    return selection ? agentInventoryColumns(selection.detail) : [];
  });
  protected readonly counts = computed(() => {
    const row = this.summary.rows()[0];
    return row
      ? SUMMARY_FIELDS.map(({ key, label }) => ({
          label,
          value: formatNumber(toNumber(row[key]) ?? 0),
        }))
      : [];
  });

  constructor() {
    this.summary.bind(() => ({
      kind: 'load',
      sql: this.linux()
        ? 'call esms_n.r_agent_dashboard_linux_summary();'
        : 'call esms_n.r_agent_dashboard_summary();',
    }));
    this.inventory.bind(() => {
      const tab = this.selectedTab();
      const fields = agentInventoryFields(tab);
      return {
        kind: 'load',
        sql: `call esms_n.${tab.id}();`,
        // Masked columns never receive identifier values.
        transform: (rows) =>
          rows.map((row) => Object.fromEntries(fields.map((field) => [field, row[field]]))),
      };
    });
    this.detail.bind(() => {
      const selection = this.detailSelection();
      if (!selection) return { kind: 'idle' };
      const fields = agentInventoryFields(selection.detail);
      return {
        kind: 'load',
        sql: selection.sql,
        transform: (rows) =>
          rows.map((row) => Object.fromEntries(fields.map((field) => [field, row[field]]))),
      };
    });
    registerReportRefresh(
      {
        loading: () => this.summary.loading() || this.inventory.loading() || this.detail.loading(),
        lastUpdated: () =>
          combinedLastUpdated(
            this.detailSelection()
              ? [this.summary, this.inventory, this.detail]
              : [this.summary, this.inventory],
          ),
      },
      () => this.refresh(),
    );
  }

  protected selectInventory(id: string): void {
    this.selection.set(id);
    this.search.set('');
    this.detailSelection.set(null);
  }

  protected changeCollectionFilter(value: string): void {
    if (isOption(COLLECTION_FILTERS, value)) this.collectionFilter.set(value);
  }

  protected refresh(): void {
    this.summary.refresh();
    this.inventory.refresh();
    this.detail.refresh();
  }
}
