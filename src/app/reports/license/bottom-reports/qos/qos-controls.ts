import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { formatNumber } from '../../../../shared/grid/columns';
import type { ReportData } from '../../../../shared/report-state/report-data';
import type { LicenseRecord } from '../../shared/report-helpers';
import { CheckFilter } from '../../../../shared/filters/check-filter';
import { inputValue } from '../../../../shared/utils/input-value';
import type { DetailParameters } from '../detail/detail-request';
import type { DetailChartOptions } from '../detail/detail-charts';
import { qosAnalysis, qosChart, type QosOrder } from './qos-chart';
import { qosDistribution } from './qos-data';

@Component({
  selector: 'app-qos-controls',
  imports: [CheckFilter],
  templateUrl: './qos-controls.html',
  styleUrls: [
    '../../shared/license-controls.scss',
    '../detail/analysis-controls.scss',
    './qos-controls.scss',
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QosControls {
  readonly data = input.required<ReportData<LicenseRecord>>();
  readonly usageData = input.required<ReportData<LicenseRecord>>();
  readonly parameters = input.required<DetailParameters>();
  readonly chartSettings =
    input.required<Pick<DetailChartOptions, 'percentile' | 'labels' | 'overlap'>>();
  readonly qosNeedsReduction = input(false);
  readonly reductionChange = output<number>();
  readonly percentileChange = output<number>();
  readonly workingHoursChange = output<number>();
  readonly categoryChange = output<DetailParameters['category']>();
  readonly retry = output<void>();
  protected readonly formatNumber = formatNumber;
  protected readonly inputValue = inputValue;

  protected readonly qosLinear = signal(true);
  protected readonly qosUsage = signal(false);
  protected readonly qosNormal = signal(true);
  protected readonly qosLinearFit = signal(false);
  protected readonly qosPolynomial = signal<QosOrder | null>(null);
  protected readonly qosExtrapolation = signal(false);
  protected readonly qosDistribution = computed(() =>
    qosDistribution(this.data().rows(), this.qosLinear()),
  );
  private readonly qosUsageDistribution = computed(() =>
    this.qosLinear() && this.qosUsage()
      ? qosDistribution(this.usageData().rows(), true, this.parameters().workingHours)
      : { points: [], crossings: [] },
  );
  protected readonly qosResult = computed(() => {
    const { points, crossings } = this.qosDistribution();
    return qosAnalysis(points, crossings, this.qosUsageDistribution().crossings, {
      linear: this.qosLinear(),
      percentage: this.chartSettings().percentile,
      reduction: this.parameters().reduction,
      showNormal: this.qosNormal(),
      showLinear: this.qosLinearFit(),
      polynomial: this.qosPolynomial(),
    });
  });
  readonly options = computed(() => {
    const { points, total } = this.qosDistribution();
    const { percentile, labels, overlap } = this.chartSettings();
    return qosChart(points, this.qosUsageDistribution().points, total, this.qosResult(), {
      linear: this.qosLinear(),
      days: this.parameters().category === 'date',
      percentage: percentile,
      labels,
      overlap,
    });
  });

  protected confirmQosReduction(control: HTMLInputElement): void {
    if (control.reportValidity()) this.reductionChange.emit(control.valueAsNumber);
  }

  protected changeAnalysisNumber(
    field: 'reduction' | 'percentile' | 'workingHours',
    event: Event,
  ): void {
    const control = event.target;
    if (!(control instanceof HTMLInputElement)) return;
    const value = control.valueAsNumber;
    switch (field) {
      case 'reduction':
        if (Number.isSafeInteger(value) && value >= 1) this.reductionChange.emit(value);
        else control.value = String(this.parameters().reduction);
        break;
      case 'percentile':
        if (value > 0 && value <= 100 && Number.isInteger(value * 10))
          this.percentileChange.emit(value);
        else control.value = String(this.chartSettings().percentile);
        break;
      case 'workingHours':
        if (value > 0 && value <= 24) this.workingHoursChange.emit(value);
        else control.value = String(this.parameters().workingHours);
        break;
    }
  }

  protected selectQosPolynomial(value: string): void {
    const order = Number(value);
    this.qosPolynomial.set(order === 2 || order === 3 || order === 4 ? order : null);
  }
}
