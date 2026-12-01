import { Injectable, computed } from '@angular/core';

import { ReportData, combinedLastUpdated } from '../../../../shared/report-state/report-data';
import { OrganizationRow } from '../../organization/organization.data';
import { LicenseScope } from '../../shared/grouped-reports';
import { SUMMARY_PERIODS, SummaryPeriod, SummaryRecord, summaryCall } from './license-summary.data';
import { configurationCall } from '../configuration/configuration-queries';

export interface SummaryChart {
  readonly id: SummaryPeriod;
  readonly title: string;
  readonly suffix: string;
  readonly data: ReportData<SummaryRecord>;
}

@Injectable()
export class SummaryLoader {
  readonly charts: readonly SummaryChart[] = SUMMARY_PERIODS.map((period) => ({
    ...period,
    data: new ReportData<SummaryRecord>(),
  }));
  readonly indicators: ReportData<SummaryRecord> = new ReportData<SummaryRecord>();
  readonly servers = new ReportData<SummaryRecord>();
  private hasConfiguration = () => false;
  private readonly reportSources: readonly ReportData<SummaryRecord>[] = [
    ...this.charts.map((chart) => chart.data),
    this.indicators,
  ];
  private readonly activeSources = computed(() =>
    this.hasConfiguration() ? [...this.reportSources, this.servers] : this.reportSources,
  );
  readonly loading = computed(() =>
    this.activeSources().some((reportData) => reportData.loading()),
  );
  readonly lastUpdated = computed(() => combinedLastUpdated(this.activeSources()));

  bind(source: () => { row: OrganizationRow; scope: LicenseScope; configuration?: string }): void {
    this.hasConfiguration = () => !!source().configuration;
    for (const chart of this.charts) {
      chart.data.bind(() => {
        const { row, scope, configuration } = source();
        return { kind: 'load', sql: summaryCall(scope, row, chart.id, configuration) };
      });
    }
    this.indicators.bind(() => {
      const { row, scope, configuration } = source();
      return { kind: 'load', sql: summaryCall(scope, row, 'indicators', configuration) };
    });
    this.servers.bind(() => {
      const { configuration } = source();
      return configuration
        ? { kind: 'load', sql: configurationCall('license_server', [configuration]) }
        : { kind: 'idle' };
    });
  }

  refresh(): void {
    for (const reportData of this.activeSources()) reportData.refresh();
  }
}
