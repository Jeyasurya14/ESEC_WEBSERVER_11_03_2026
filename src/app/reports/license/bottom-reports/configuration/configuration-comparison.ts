import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { forkJoin, map } from 'rxjs';
import { ApiService } from '../../../../core/api/api.service';
import { BrowserStorage } from '../../../../core/storage/browser-storage.service';
import { MetricChart } from '../../../../shared/charts/metric-chart';
import { CheckFilter } from '../../../../shared/filters/check-filter';
import { ReportData } from '../../../../shared/report-state/report-data';
import {
  reportTimes,
  validReportDates,
  validReportTimes,
} from '../../../../shared/report-state/report-controls';
import { registerReportRefresh } from '../../../../shared/report-state/report-refresh';
import { formatDateTime, formatSqlDate } from '../../../../shared/utils/dates';
import { inputValue, isOption } from '../../../../shared/utils/input-value';
import { LICENSE_CHART_CONFIG } from '../../shared/license-chart-config';
import type { LicenseRecord } from '../../shared/report-helpers';
import type { DrilldownRange } from '../drilldown-range';
import { UTILIZATION_PERIODS, utilizationDates } from '../utilization/utilization-data';
import {
  CONFIGURATION_PERIODS,
  configurationCall,
  configurationServerCall,
  type ConfigurationPeriod,
} from './configuration-queries';

@Component({
  selector: 'app-configuration-comparison',
  imports: [CheckFilter, MetricChart],
  templateUrl: './configuration-comparison.html',
  styleUrl: '../../shared/license-controls.scss',
  host: { class: 'report-page report-fill' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfigurationComparison {
  readonly configuration = input.required<string>();
  readonly range = input.required<DrilldownRange>();
  private readonly storage = inject(BrowserStorage);
  private readonly api = inject(ApiService);
  protected readonly servers = new ReportData<LicenseRecord>();
  protected readonly inputValue = inputValue;
  protected readonly periods = CONFIGURATION_PERIODS;
  protected readonly periodLabels = UTILIZATION_PERIODS;
  protected readonly chartConfig = LICENSE_CHART_CONFIG;
  protected readonly period = signal<ConfigurationPeriod>('date');
  protected readonly start = linkedSignal(() => formatSqlDate(this.range().startDate));
  protected readonly end = linkedSignal(() => formatSqlDate(this.range().endDate));
  protected readonly startTime = signal(reportTimes(this.storage).startTime);
  protected readonly endTime = signal(reportTimes(this.storage).endTime);
  protected readonly choices = computed(() => {
    const pairs = new Map<
      string,
      { key: string; server: string; license: string; label: string }
    >();
    for (const row of this.servers.rows()) {
      const server = row['server'];
      const license = row['lic'];
      if (typeof server !== 'string' || !server || typeof license !== 'string' || !license)
        continue;
      const key = JSON.stringify([server, license]);
      const label = [server, row['lic_name'] || license].join(' / ');
      pairs.set(key, { key, server, license, label });
    }
    return [...pairs.values()];
  });
  protected readonly selected = signal<ReadonlySet<string>>(new Set());
  private readonly comparison = rxResource({
    params: () => {
      const window = {
        start: this.start(),
        end: this.end(),
        startTime: this.startTime(),
        endTime: this.endTime(),
      };
      if (!validReportDates(window) || !validReportTimes(window)) return undefined;
      const choices = this.choices().filter(({ key }) => this.selected().has(key));
      const period = this.period();
      const dates = utilizationDates(period, window);
      return choices.length ? { period, window: { ...window, ...dates }, choices } : undefined;
    },
    stream: ({ params }) =>
      forkJoin(
        params.choices.map(({ server, license, label }) =>
          this.api
            .call<LicenseRecord[]>(
              configurationServerCall(params.period, params.window, server, license),
            )
            .pipe(
              map((response) => {
                if (response.status !== 'PASS' || !Array.isArray(response.message)) {
                  throw new Error('Unable to load the comparison.');
                }
                return response.message.map((row) => ({
                  ...row,
                  server,
                  lic_name: row['lic_name'] ?? label,
                }));
              }),
            ),
        ),
      ).pipe(map((rows) => ({ rows: rows.flat(), loadedAt: new Date() }))),
  });
  protected readonly loading = computed(
    () => this.servers.loading() || this.comparison.isLoading(),
  );
  protected readonly rows = computed(() =>
    this.comparison.hasValue() ? this.comparison.value().rows : [],
  );
  protected readonly error = computed(
    () => this.servers.error() || (this.comparison.error() ? 'Unable to load the comparison.' : ''),
  );

  constructor() {
    this.servers.bind(() => ({
      kind: 'load',
      sql: configurationCall('server_list', [this.configuration()]),
    }));
    registerReportRefresh(
      {
        loading: this.loading,
        lastUpdated: () =>
          this.comparison.hasValue() ? formatDateTime(this.comparison.value().loadedAt) : '',
      },
      () => this.refresh(),
    );
  }

  protected toggle(key: string): void {
    this.selected.update((previous) => {
      const next = new Set(previous);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  protected changePeriod(value: string): void {
    if (isOption(this.periods, value)) this.period.set(value);
  }

  protected refresh(): void {
    this.servers.refresh();
    this.comparison.reload();
  }
}
