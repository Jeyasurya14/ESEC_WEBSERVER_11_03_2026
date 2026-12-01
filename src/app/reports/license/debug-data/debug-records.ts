import { inputValue } from '../../../shared/utils/input-value';
import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { BrowserStorage } from '../../../core/storage/browser-storage.service';
import { SearchFilter } from '../../../shared/filters/search-filter';
import { DataGrid } from '../../../shared/grid/data-grid';
import { reportDates } from '../../../shared/report-state/report-controls';
import { ReportData, sqlQuery } from '../../../shared/report-state/report-data';
import { formatSqlDate } from '../../../shared/utils/dates';
import { defaultLicensePeriod, type LicenseRecord } from '../shared/report-helpers';
import { debugRecordColumns, debugRecordsCall, type DebugDataRow } from './debug-data.data';

@Component({
  selector: 'app-license-debug-records',
  imports: [DataGrid, SearchFilter],
  host: { class: 'report-page report-fill', role: 'region', 'aria-label': 'Debug records' },
  providers: [ReportData],
  template: `
    <div class="report-toolbar" role="toolbar" aria-label="Debug record filters">
      <strong>{{ row().server }} / {{ row().lic }}</strong>
      <app-search-filter [(text)]="searchText" />
      <input
        type="date"
        aria-label="Debug start date"
        [value]="startDate()"
        (change)="startDate.set(inputValue($event))"
      />
      <input
        type="date"
        aria-label="Debug end date"
        [value]="endDate()"
        (change)="endDate.set(inputValue($event))"
      />
      <button type="button" class="action" (click)="refresh()">Refresh</button>
      <button type="button" class="action" (click)="closed.emit()">Close details</button>
    </div>
    <app-data-grid
      [rows]="reportData.rows()"
      [columns]="columns"
      [search]="searchText()"
      [loading]="reportData.loading()"
      [emptyText]="reportData.error() || 'No debug records for this license and date range.'"
      (filtersCleared)="searchText.set('')"
    />
  `,
  styleUrl: '../shared/license-controls.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DebugRecords {
  protected readonly inputValue = inputValue;

  readonly row = input.required<DebugDataRow>();
  readonly closed = output<void>();
  readonly reportData = inject<ReportData<LicenseRecord>>(ReportData);
  readonly searchText = signal('');
  private readonly storage = inject(BrowserStorage);
  readonly startDate = signal('');
  readonly endDate = signal('');
  readonly columns = debugRecordColumns;

  constructor() {
    const { startDate, endDate } = defaultLicensePeriod(new Date());
    const dates = reportDates(this.storage, {
      start: formatSqlDate(startDate),
      end: formatSqlDate(endDate),
    });
    this.startDate.set(dates.start);
    this.endDate.set(dates.end);
    this.reportData.bind(() =>
      sqlQuery(debugRecordsCall(this.row(), { start: this.startDate(), end: this.endDate() }), {
        kind: 'invalid',
        message: 'Choose a license and a valid date range.',
      }),
    );
  }
  refresh(): void {
    this.reportData.refresh();
  }
}
