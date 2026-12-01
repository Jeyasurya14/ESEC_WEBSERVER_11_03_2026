import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Options } from 'highcharts';
import { HighchartsChartComponent } from 'highcharts-angular';
import { HeatmapChart } from '../heatmap/heatmap-chart';

/** Minimal read-only state; chart rendering never owns or changes the report's data. */
export interface ReportChartSource {
  loading: () => boolean;
  error: () => string;
  rows: () => readonly unknown[];
}

@Component({
  selector: 'app-report-chart',
  host: { '[class.matrix]': "options().chart?.type === 'heatmap'" },
  imports: [HighchartsChartComponent, HeatmapChart],
  template: `
    @if (source().loading()) {
      <p class="report-message" role="status">Loading {{ label() }}…</p>
    } @else if (source().error()) {
      <div class="report-message" role="alert">
        <p>{{ source().error() }}</p>
        <button type="button" (click)="retry.emit()">Retry</button>
      </div>
    } @else if (!source().rows().length) {
      <p class="report-message" role="status">No data to show.</p>
    } @else {
      <ng-content />
      @if (options().chart?.type === 'heatmap') {
        <app-heatmap-chart
          [options]="options()"
          [dateDescending]="dateDescending()"
          (dateOrderChange)="dateOrderChange.emit($event)"
        />
      } @else {
        <highcharts-chart [options]="options()" [oneToOne]="matchSeries()" />
      }
    }
  `,
  styleUrl: './report-chart.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportChart {
  readonly source = input.required<ReportChartSource>();
  readonly options = input.required<Options>();
  readonly label = input('report');
  readonly matchSeries = input(false);
  readonly dateDescending = input<boolean>();
  readonly dateOrderChange = output<boolean>();
  readonly retry = output<void>();
}
