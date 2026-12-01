import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { formatNumber } from '../../../../shared/grid/columns';
import type { ReportData } from '../../../../shared/report-state/report-data';
import type { LicenseRecord } from '../../shared/report-helpers';
import { historyTotals } from './history-chart';

@Component({
  selector: 'app-history-controls',
  templateUrl: './history-controls.html',
  styleUrls: [
    '../../shared/license-controls.scss',
    '../detail/analysis-controls.scss',
    './history-controls.scss',
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistoryControls {
  readonly data = input.required<ReportData<LicenseRecord>>();
  readonly reduction = input.required<number>();
  readonly percentile = input.required<number>();
  readonly historyLevelCount = input.required<number>();
  readonly reductionChange = output<number>();
  readonly percentileChange = output<number>();
  readonly retry = output<void>();
  protected readonly formatNumber = formatNumber;
  protected readonly historySummary = computed(() => historyTotals(this.data().rows()[0]));

  protected changeAnalysisNumber(field: 'reduction' | 'percentile', event: Event): void {
    const control = event.target;
    if (!(control instanceof HTMLInputElement)) return;
    const value = control.valueAsNumber;
    if (field === 'reduction') {
      if (Number.isSafeInteger(value) && value >= 1) this.reductionChange.emit(value);
      else control.value = String(this.reduction());
    } else if (Number.isSafeInteger(value) && value >= 0 && value <= 100) {
      this.percentileChange.emit(value);
    } else {
      control.value = String(this.percentile());
    }
  }
}
