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
import { SearchFilter } from '../../../../shared/filters/search-filter';
import { DataGrid } from '../../../../shared/grid/data-grid';
import { ReportData } from '../../../../shared/report-state/report-data';
import { reportParameter, validReportDates } from '../../../../shared/report-state/report-controls';
import { registerReportRefresh } from '../../../../shared/report-state/report-refresh';
import { formatSqlDate } from '../../../../shared/utils/dates';
import { inputValue, isOption } from '../../../../shared/utils/input-value';
import type { LicenseRecord } from '../../shared/report-helpers';
import { configurationPercentileColumns, configurationUserColumns } from './configuration-columns';
import type { DrilldownRange } from '../drilldown-range';
import { UTILIZATION_PERIODS, utilizationDates } from '../utilization/utilization-data';
import {
  CONFIGURATION_PERIODS,
  configurationCall,
  configurationPercentileRows,
  type ConfigurationPeriod,
  type PercentileGrouping,
} from './configuration-queries';

@Component({
  selector: 'app-configuration-grid',
  imports: [DataGrid, SearchFilter],
  templateUrl: './configuration-grid.html',
  styleUrl: '../../shared/license-controls.scss',
  host: { class: 'report-page report-fill' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfigurationGrid {
  readonly configuration = input.required<string>();
  readonly range = input.required<DrilldownRange>();
  readonly view = input.required<'user' | 'percentile'>();
  protected readonly inputValue = inputValue;
  private readonly storage = inject(BrowserStorage);
  protected readonly report = new ReportData<LicenseRecord>();
  private readonly issued = new ReportData<LicenseRecord>();
  protected readonly start = linkedSignal(() => formatSqlDate(this.range().startDate));
  protected readonly end = linkedSignal(() => formatSqlDate(this.range().endDate));
  protected readonly search = signal('');
  protected readonly grouping = signal<PercentileGrouping>('p');
  protected readonly percentile = signal(reportParameter(this.storage, 'percentile', 95));
  protected readonly periods = CONFIGURATION_PERIODS;
  protected readonly periodLabels = UTILIZATION_PERIODS;
  protected readonly period = signal<ConfigurationPeriod>('date');
  protected readonly rows = computed(() => {
    const rows = this.report.rows();
    return this.view() === 'user'
      ? rows
      : configurationPercentileRows(rows, this.issued.rows(), this.grouping(), this.percentile());
  });
  protected readonly columns = computed(() =>
    this.view() === 'user'
      ? configurationUserColumns()
      : configurationPercentileColumns(this.grouping()),
  );
  protected readonly loading = computed(() => this.report.loading() || this.issued.loading());
  protected readonly error = computed(() => this.report.error() || this.issued.error());

  constructor() {
    this.report.bind(() => {
      const dates = { start: this.start(), end: this.end() };
      if (!validReportDates(dates))
        return { kind: 'invalid', message: 'Choose a valid date range.' };
      const configuration = this.configuration();
      if (this.view() === 'percentile') {
        const sql = configurationCall(`percentile_${this.grouping()}`, [
          dates.start,
          dates.end,
          configuration,
        ]);
        return { kind: 'load', sql };
      }
      const user = this.report.userId();
      if (!user) return { kind: 'idle' };
      const period = this.period();
      const { start, end } = utilizationDates(period, dates);
      return {
        kind: 'load',
        sql: configurationCall('user', [user, configuration, period, start, end]),
      };
    });
    this.issued.bind(() =>
      this.view() === 'percentile'
        ? {
            kind: 'load',
            sql: configurationCall(`percentile_${this.grouping()}_qty_i`, [this.configuration()]),
          }
        : { kind: 'idle' },
    );
    registerReportRefresh(
      {
        loading: this.loading,
        lastUpdated: this.report.lastUpdated,
      },
      () => {
        this.report.refresh();
        if (this.view() === 'percentile') this.issued.refresh();
      },
    );
  }

  protected changePeriod(value: string): void {
    if (isOption(this.periods, value)) this.period.set(value);
  }

  protected changePercentile(value: string): void {
    const rank = Number(value);
    if (value && Number.isFinite(rank) && rank >= 0 && rank <= 100) this.percentile.set(rank);
  }
}
