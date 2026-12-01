import { inputValue } from '../../../../shared/utils/input-value';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { BrowserStorage } from '../../../../core/storage/browser-storage.service';
import { Dropdown } from '../../../../shared/filters/dropdown';
import { CheckFilter } from '../../../../shared/filters/check-filter';
import { SearchFilter } from '../../../../shared/filters/search-filter';
import { DataGrid } from '../../../../shared/grid/data-grid';
import { ReportData, sqlQuery } from '../../../../shared/report-state/report-data';
import { ReportSettings } from '../../../../shared/report-state/report-settings.service';
import { OrganizationRow } from '../../organization/organization.data';
import { DrilldownRange } from '../drilldown-range';
import { formatSqlDate } from '../../../../shared/utils/dates';
import { registerReportRefresh } from '../../../../shared/report-state/report-refresh';
import { validPeriod, type LicenseRecord } from '../../shared/report-helpers';
import { LicenseScope } from '../../shared/grouped-reports';
import { GroupReportRequest, GroupReportView, groupReportCall } from './group-queries';
import { detailColumns } from '../detail/detail-columns';
import { groupDepartmentColumns } from './group-department-columns';
import { groupMemberUsageColumns } from './group-member-columns';
import { MetricChart } from '../../../../shared/charts/metric-chart';
import { LICENSE_CHART_CONFIG } from '../../shared/license-chart-config';
import {
  reportDates,
  reportParameter,
  reportTimes,
} from '../../../../shared/report-state/report-controls';

@Component({
  selector: 'app-group-details',
  imports: [DataGrid, Dropdown, CheckFilter, SearchFilter, MetricChart],
  template: `
    <div class="report-toolbar" role="toolbar" aria-label="License detail filters">
      <app-search-filter [(text)]="searchText" />
      @if (view() !== 'department') {
        <label class="filter"
          ><span class="filter-label">From</span
          ><input type="date" [value]="startDate()" (change)="startDate.set(inputValue($event))"
        /></label>
        <label class="filter"
          ><span class="filter-label">To</span
          ><input type="date" [value]="endDate()" (change)="endDate.set(inputValue($event))"
        /></label>
      }
      @if (view() === 'checkoutCount') {
        <input
          type="time"
          aria-label="Start time"
          [value]="startTime()"
          (change)="startTime.set(inputValue($event))"
        />
        <input
          type="time"
          aria-label="End time"
          [value]="endTime()"
          (change)="endTime.set(inputValue($event))"
        />
      }
      @if (view() === 'hours') {
        <app-dropdown
          ariaLabel="Granularity"
          [options]="granularityOptions"
          [value]="granularity()"
          (valueChange)="chooseGranularity($event)"
        />
      }
      @if (
        view() === 'usage' ||
        view() === 'utilizationHours' ||
        (view() === 'hours' && granularity() === 'month')
      ) {
        <app-check-filter
          label="Working Days"
          [checked]="workingDaysOnly()"
          (toggled)="workingDaysOnly.set(!workingDaysOnly())"
        />
      }
      @if (hasChart()) {
        <button type="button" class="action" (click)="showChart.set(!showChart())">
          {{ showChart() ? 'Grid View' : 'Chart View' }}
        </button>
      }
      <span class="toolbar-trailing row-count">Rows : {{ rows().length }}</span>
    </div>
    @if (showChart() && hasChart() && !reportData.loading() && !reportData.error()) {
      <app-metric-chart [rows]="rows()" [config]="chartConfig" [search]="searchText()" />
    } @else {
      <app-data-grid
        [rows]="rows()"
        [columns]="columns()"
        [search]="searchText()"
        [loading]="reportData.loading()"
        [emptyText]="reportData.error()"
        (rowCount)="rowCount.set($event)"
        (filtersCleared)="searchText.set('')"
      />
    }
  `,
  styleUrl: '../../shared/license-controls.scss',
  host: { class: 'report-page report-fill' },
  providers: [ReportData],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GroupDetails {
  protected readonly inputValue = inputValue;
  protected readonly chartConfig = LICENSE_CHART_CONFIG;

  readonly row = input.required<OrganizationRow>();
  readonly scope = input.required<Exclude<LicenseScope, 'organization'>>();
  readonly view = input.required<GroupReportView>();
  readonly range = input.required<DrilldownRange>();
  readonly settings = input.required<ReportSettings>();
  readonly inheritRange = input(false);
  readonly reportData = inject<ReportData<LicenseRecord>>(ReportData);
  private readonly storage = inject(BrowserStorage);
  private readonly rangeDates = computed(() => {
    const dates = {
      start: formatSqlDate(this.range().startDate),
      end: formatSqlDate(this.range().endDate),
    };
    return this.inheritRange() ? dates : reportDates(this.storage, dates);
  });
  // Reset from the inputs whenever they change, but stay editable from the toolbar.
  readonly startDate = linkedSignal(() => this.rangeDates().start);
  readonly endDate = linkedSignal(() => this.rangeDates().end);
  readonly startTime = signal(reportTimes(this.storage).startTime);
  readonly endTime = signal(reportTimes(this.storage).endTime);
  readonly workingHours = linkedSignal(() =>
    reportParameter(
      this.storage,
      this.view() === 'longDuration' ? 'longDuration' : 'usageHours',
      this.settings().workingHoursPerDay,
    ),
  );
  readonly workingDaysOnly = linkedSignal(() => this.range().workingDaysOnly);
  readonly granularity = signal<GroupReportRequest['granularity']>('date');
  readonly searchText = signal('');
  readonly showChart = signal(true);
  readonly rowCount = signal('');
  readonly hasChart = computed(() => ['hours', 'utilizationHours', 'date'].includes(this.view()));
  readonly granularityOptions = [
    { value: 'date', label: 'Date' },
    { value: 'month', label: 'Month' },
  ];
  readonly rows = computed(() =>
    this.view() === 'usage'
      ? this.reportData.rows().filter((row) => row['lic'] === this.row().lic)
      : this.reportData.rows(),
  );
  readonly columns = computed(() => {
    const view = this.view();
    const settings = this.settings();
    switch (view) {
      case 'department':
        return groupDepartmentColumns(settings);
      case 'member':
        return groupMemberUsageColumns(settings);
      default:
        return detailColumns(view, {
          settings,
          scope: this.scope(),
          granularity: this.granularity(),
          usageView: 'summary',
          rows: [],
        });
    }
  });
  private readonly reportQuery = computed(() => {
    if (!validPeriod(this.startDate(), this.endDate())) return null;
    return groupReportCall({
      row: this.row(),
      scope: this.scope(),
      view: this.view(),
      start: this.startDate(),
      end: this.endDate(),
      startTime: this.startTime(),
      endTime: this.endTime(),
      workingHours: this.workingHours(),
      workingDays: this.workingDaysOnly(),
      granularity: this.granularity(),
    });
  });
  constructor() {
    this.reportData.bind(() =>
      sqlQuery(this.reportQuery(), { kind: 'invalid', message: 'Choose a valid date range.' }),
    );
    registerReportRefresh(
      this.reportData,
      () => this.refresh(),
      () => ({
        ...(this.view() !== 'department'
          ? {
              dates: {
                value: () => ({ start: this.startDate(), end: this.endDate() }),
                set: (dates) => {
                  this.startDate.set(dates.start);
                  this.endDate.set(dates.end);
                },
              },
            }
          : {}),
        ...(this.view() === 'checkoutCount'
          ? {
              times: {
                value: () => ({
                  startTime: this.startTime().slice(0, 5),
                  endTime: this.endTime().slice(0, 5),
                }),
                set: (times) => {
                  this.startTime.set(times.startTime);
                  this.endTime.set(times.endTime);
                },
              },
            }
          : {}),
        ...(['hours', 'longDuration'].includes(this.view())
          ? {
              parameters: {
                value: () =>
                  this.view() === 'longDuration'
                    ? { longDuration: this.workingHours() }
                    : { usageHours: this.workingHours() },
                set: (values) => this.workingHours.set(values.longDuration ?? values.usageHours!),
              },
            }
          : {}),
      }),
    );
  }
  chooseGranularity(value: string): void {
    if (value === 'date' || value === 'month') this.granularity.set(value);
  }
  refresh(): void {
    this.reportData.refresh();
  }
}
