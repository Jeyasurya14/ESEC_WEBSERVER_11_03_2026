import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { Options } from 'highcharts';
import { HighchartsChartComponent } from 'highcharts-angular';
import { HeatmapChart } from '../heatmap/heatmap-chart';
import { HeatmapControls } from '../heatmap/heatmap-controls';
import { Dropdown } from '../filters/dropdown';
import {
  DEFAULT_REPORT_SETTINGS,
  HeatmapColorScale,
} from '../report-state/report-settings.service';
import { heatmapChartOptions } from '../heatmap/heatmap-options';
import {
  chartRows,
  chartMetrics,
  chartMetric,
  metricLineChart,
  type ChartRow,
  type MetricChartConfig,
} from './metric-chart.utils';

@Component({
  selector: 'app-metric-chart',
  imports: [HighchartsChartComponent, Dropdown, HeatmapControls, HeatmapChart],
  template: `
    @if (!heatmap()) {
      <div class="report-toolbar">
        <span class="filter-label">Metric</span
        ><app-dropdown
          ariaLabel="Chart metric"
          [options]="metrics()"
          [value]="chosenMetric()"
          (valueChange)="selectedMetric.set($event)"
        />
      </div>
    }
    @if (heatmap()) {
      <app-heatmap-controls
        [colors]="heatmapColors()"
        [(metric)]="heatmapMetric"
        [(used)]="showUsed"
        [(issued)]="showIssued"
        [(hidden)]="hiddenBands"
        [(descending)]="sortDescending"
      />
    }
    @if (plottedRows().length) {
      @if (heatmap()) {
        <app-heatmap-chart [options]="chartOptions()" />
      } @else {
        <highcharts-chart [options]="chartOptions()" />
      }
    } @else {
      <p class="empty">No data to chart.</p>
    }
  `,
  styles: `
    :host {
      display: flex;
      flex: 1;
      min-height: 0;
      flex-direction: column;
      overflow: hidden;
    }
    highcharts-chart {
      display: block;
      flex: 1;
      min-height: 300px;
    }
    app-heatmap-chart {
      display: flex;
      flex: 1;
      min-height: 0;
      min-width: 0;
    }
    .empty {
      margin: auto;
      color: #62758c;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MetricChart {
  readonly rows = input.required<readonly ChartRow[]>();
  readonly config = input.required<MetricChartConfig>();
  readonly heatmapColors = input(DEFAULT_REPORT_SETTINGS.heatmapColors);
  readonly heatmap = input(false);
  readonly search = input('');
  readonly plottedRows = computed(() => chartRows(this.rows(), this.search()));
  readonly selectedMetric = signal('');
  readonly hiddenBands = signal<readonly (keyof HeatmapColorScale)[]>([]);
  readonly sortDescending = signal(false);
  readonly heatmapMetric = signal<'peak' | 'average'>('peak');
  readonly showUsed = signal(false);
  readonly showIssued = signal(false);
  readonly metrics = computed(() => chartMetrics(this.plottedRows(), this.config().excludedFields));
  readonly chosenMetric = computed(() =>
    chartMetric(this.metrics(), this.selectedMetric(), this.config().preferredFields),
  );
  readonly chartOptions = computed<Options>(() => {
    if (this.heatmap())
      return heatmapChartOptions(this.plottedRows(), this.heatmapColors(), {
        metric: this.heatmapMetric(),
        showUsed: this.showUsed(),
        showIssued: this.showIssued(),
        hiddenBands: this.hiddenBands(),
        dateDescending: this.sortDescending(),
      });
    return metricLineChart(this.plottedRows(), this.chosenMetric(), this.config());
  });
}
