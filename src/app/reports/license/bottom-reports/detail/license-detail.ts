import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { BrowserStorage, StorageKey } from '../../../../core/storage/browser-storage.service';
import { TabService } from '../../../../features/tabs/tab.service';
import { ReportChart } from '../../../../shared/charts/report-chart';
import { CheckFilter } from '../../../../shared/filters/check-filter';
import { SearchFilter } from '../../../../shared/filters/search-filter';
import { formatNumber } from '../../../../shared/grid/columns';
import { DataGrid } from '../../../../shared/grid/data-grid';
import { heatmapSeries } from '../../../../shared/heatmap/heatmap-chart.utils';
import { HeatmapControls } from '../../../../shared/heatmap/heatmap-controls';
import {
  ReportControls,
  reportDates,
  reportParameter,
  reportTimes,
  validReportTimes,
} from '../../../../shared/report-state/report-controls';
import {
  ReportData,
  combinedLastUpdated,
  sqlQuery,
} from '../../../../shared/report-state/report-data';
import { registerReportRefresh } from '../../../../shared/report-state/report-refresh';
import {
  DEFAULT_REPORT_SETTINGS,
  ReportSettings,
} from '../../../../shared/report-state/report-settings.service';
import { formatDate, formatSqlDate, parseDate } from '../../../../shared/utils/dates';
import { inputValue, isOption } from '../../../../shared/utils/input-value';
import { OrganizationRow } from '../../organization/organization.data';
import type { LicenseScope } from '../../shared/grouped-reports';
import type { LicenseRecord } from '../../shared/report-helpers';
import { configurationDetailQuery } from '../configuration/configuration-detail-queries';
import { DrilldownRange } from '../drilldown-range';
import { HistoryControls } from '../history/history-controls';
import { QosControls } from '../qos/qos-controls';
import { utilizationComparisonChart } from '../utilization/utilization-chart';
import {
  DEFAULT_UTILIZATION_SERIES,
  UTILIZATION_PERIODS,
  UTILIZATION_SERIES,
  UtilizationPeriod,
  UtilizationSeriesId,
  UtilizationWindow,
  utilizationLabel,
  utilizationQuery,
  utilizationStatistics,
} from '../utilization/utilization-data';
import { DetailChartOptions, detailChart } from './detail-charts';
import { detailColumns } from './detail-columns';
import { debugDataColumns } from '../debug-data/debug-data-columns';
import { usageUserColumns } from '../usage/usage-columns';
import { utilizationHoursUserColumns } from '../utilization-hours/utilization-hours-columns';
import { DetailParameters, DetailView, debugSessionQuery, detailQuery } from './detail-queries';
import { DETAIL_REPORTS } from './detail-reports';
import {
  DETAIL_CHOICES,
  DetailLayout,
  DetailSelectField,
  defaultLayout,
  detailGridRows,
  detailRows,
  detailUsageStats,
  selectedDetailRows,
} from './license-detail.utils';

export { DEFAULT_REPORT_SETTINGS as DEFAULT_DETAIL_SETTINGS } from '../../../../shared/report-state/report-settings.service';
const DEFAULT_DETAIL_SETTINGS = DEFAULT_REPORT_SETTINGS;

const DEFAULT_PARAMETERS: DetailParameters = {
  start: '',
  end: '',
  startTime: '00:00',
  endTime: '23:59',
  workingDays: false,
  workingHours: 24,
  businessHours: false,
  granularity: 'date',
  usageView: 'summary',
  checkoutView: 'date',
  category: 'date',
  reduction: 1,
  newCalculation: false,
};

const DEFAULT_CHART_SETTINGS: DetailChartOptions = {
  percentage: false,
  visible: DEFAULT_UTILIZATION_SERIES,
  labels: false,
  overlap: false,
  percentile: 95,
  heatmapMetric: 'peak',
  showIssued: false,
  showUsed: false,
};

const INVALID_PARAMETERS =
  'Choose valid dates, times, working hours and a reduction of at least 1.';

interface DetailContext {
  view: DetailView;
  row: OrganizationRow;
  range: DrilldownRange;
}

@Component({
  selector: 'app-license-detail',
  host: { '[class.heatmap-report]': "view() === 'heatmap'" },
  imports: [
    CheckFilter,
    SearchFilter,
    DataGrid,
    ReportChart,
    HeatmapControls,
    HistoryControls,
    QosControls,
  ],
  templateUrl: './license-detail.html',
  styleUrls: ['../../shared/license-controls.scss', './license-detail.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LicenseDetail {
  protected readonly inputValue = inputValue;
  protected readonly formatNumber = formatNumber;
  protected readonly formatDate = formatDate;

  readonly view = input.required<DetailView>();
  readonly row = input.required<OrganizationRow>();
  readonly range = input.required<DrilldownRange>();
  readonly settings = input<ReportSettings>(DEFAULT_DETAIL_SETTINGS);
  readonly scope = input<LicenseScope>('organization');
  readonly configuration = input<string>();
  readonly inheritRange = input(false);
  readonly scatterWindow = input<UtilizationWindow | null>(null);
  protected readonly mainData = new ReportData<LicenseRecord>();
  protected readonly extraData = new ReportData<LicenseRecord>();
  protected readonly comparisonData = new ReportData<LicenseRecord>();
  private readonly storage = inject(BrowserStorage);
  private readonly tabs = inject(TabService, { optional: true });
  protected readonly reportInfo = computed(() => DETAIL_REPORTS[this.view()]);
  protected readonly reportSelection = computed(() => {
    const row = this.row();
    return (
      this.configuration() ??
      [row.sw, row.server, row.lic_name || row.lic, row.divn, row.dept, row.g_type, row.g_name]
        .filter(Boolean)
        .join(', ')
    );
  });

  private readonly context = computed<DetailContext>(() => ({
    view: this.view(),
    row: this.row(),
    range: this.range(),
  }));
  private readonly qosReductionConfirmed = linkedSignal({
    source: this.context,
    computation: () => false,
  });
  protected readonly qosNeedsReduction = computed(() => {
    const threshold = this.settings().qosReductionThreshold;
    return (
      this.view() === 'qos' &&
      threshold !== undefined &&
      threshold > 0 &&
      this.row().l_qty_i > threshold &&
      !this.qosReductionConfirmed()
    );
  });
  protected readonly parameters = linkedSignal<
    { context: DetailContext; hours: number; scatter: UtilizationWindow | null },
    DetailParameters
  >({
    source: () => ({
      context: this.context(),
      hours: this.settings().workingHoursPerDay,
      scatter: this.scatterWindow(),
    }),
    computation: ({ context, hours, scatter }, previous) => {
      const workingHours = reportParameter(
        this.storage,
        context.view === 'longDuration' ? 'longDuration' : 'usageHours',
        hours,
      );
      // A settings-only change updates the hours and keeps the user's other edits.
      if (previous?.source.context === context && previous.source.scatter === scatter) {
        return { ...previous.value, workingHours };
      }
      const usageTimes = {
        startTime: this.storage.get(StorageKey.workingHourStart)?.slice(0, 5) ?? '',
        endTime: this.storage.get(StorageKey.workingHourEnd)?.slice(0, 5) ?? '',
      };
      const rangeDates = {
        start: formatSqlDate(context.range.startDate),
        end: formatSqlDate(context.range.endDate),
      };
      return {
        ...(previous?.value ?? DEFAULT_PARAMETERS),
        ...(this.inheritRange() ? rangeDates : reportDates(this.storage, rangeDates)),
        ...(context.view === 'qos' && validReportTimes(usageTimes)
          ? usageTimes
          : reportTimes(this.storage)),
        ...scatter,
        workingHours,
        workingDays: context.view === 'heatmap',
        ...(context.view === 'qos' ? { reduction: 1, category: 'date', businessHours: false } : {}),
        granularity: scatter
          ? 'scatter'
          : context.view === 'hours' || context.view === 'utilizationHours'
            ? 'month'
            : 'date',
      };
    },
  });
  protected readonly chartSettings = linkedSignal<DetailView, DetailChartOptions>({
    source: this.view,
    computation: (view) => ({
      ...DEFAULT_CHART_SETTINGS,
      labels: view === 'utilization' || view === 'history' || view === 'qos',
      showUsed: view === 'heatmap',
      showIssued: view === 'heatmap',
      dateDescending: view === 'heatmap',
      percentile: view === 'qos' ? 90 : reportParameter(this.storage, 'percentile', 95),
    }),
  });
  protected readonly searchText = signal('');
  protected readonly layout = linkedSignal<DetailContext, DetailLayout>({
    source: this.context,
    computation: ({ view }) => defaultLayout(view),
  });
  protected readonly groupField = signal('');
  protected readonly selectedRow = linkedSignal<DetailContext, LicenseRecord | null>({
    source: this.context,
    computation: () => null,
  });
  protected readonly selectedUser = linkedSignal<DetailContext, string>({
    source: this.context,
    computation: () => '',
  });
  protected readonly utilizationPeriods = UTILIZATION_PERIODS;
  protected readonly utilizationPeriodButtons = computed<readonly UtilizationPeriod[]>(() => {
    const periods: UtilizationPeriod[] = ['date', 'week', 'month', 'qtr', 'year'];
    return this.configuration() ? periods : ['scatter', ...periods];
  });
  protected readonly scatter = computed(
    () => this.view() === 'utilization' && this.parameters().granularity === 'scatter',
  );
  protected readonly comparisonDate = signal('');
  protected readonly comparisonDays = signal(3);
  private readonly comparisonDialog = viewChild<ElementRef<HTMLDialogElement>>('comparisonDialog');
  protected readonly comparisonChart = computed(() =>
    utilizationComparisonChart(this.comparisonData.rows(), this.scope()),
  );
  private readonly gridDisplay = signal<{ source: LicenseRecord[]; rows: LicenseRecord[] } | null>(
    null,
  );
  private readonly mainQuery = computed(() =>
    this.qosNeedsReduction() ? null : this.detailSql(false),
  );
  private readonly extraQuery = computed(() =>
    this.qosNeedsReduction()
      ? null
      : this.view() === 'debugData' && this.selectedRow()
        ? debugSessionQuery(this.selectedRow()!, this.parameters())
        : this.detailSql(true),
  );
  protected readonly rows = computed(() =>
    detailRows(
      this.mainData.rows(),
      this.view(),
      this.parameters(),
      this.configuration() ? '' : this.row().lic,
      this.selectedUser(),
    ),
  );
  protected readonly gridRows = computed(() =>
    detailGridRows(this.rows(), this.view(), this.parameters().usageView, this.groupField()),
  );
  protected readonly utilizationRows = computed(() => {
    const displayed = this.gridDisplay();
    const rows = this.gridRows();
    return displayed?.source === rows ? displayed.rows : rows;
  });
  protected readonly utilizationStats = computed(() =>
    utilizationStatistics(
      this.utilizationRows(),
      this.scatter() ? (this.extraData.rows()[0] ?? {}) : undefined,
    ),
  );
  protected readonly seriesControls = computed(() => {
    const { metrics } = this.utilizationStats();
    const percentage = this.chartSettings().percentage;
    return UTILIZATION_SERIES.filter(
      ({ id }) => (id !== 'ISSUED' || !percentage) && (id !== 'USER' || !this.scatter()),
    ).map(({ id, color, label }) => ({
      id,
      color,
      title: label,
      text:
        id === 'ISSUED'
          ? this.scope() === 'group' && !this.scatter()
            ? 'RESERVED'
            : 'ISSUED'
          : id === 'USER'
            ? 'DISTINCT USER'
            : utilizationLabel(id, metrics.get(id)),
    }));
  });
  protected readonly columns = computed(() =>
    detailColumns(this.view(), {
      settings: this.settings(),
      scope: this.scope(),
      configuration: !!this.configuration(),
      granularity: this.parameters().granularity,
      usageView: this.parameters().usageView,
      groupField: this.groupField(),
      rows:
        this.view() === 'usage' && this.parameters().usageView === 'matrix' ? this.gridRows() : [],
      selectRow: (row) => this.selectRow(row),
    }),
  );
  protected readonly extraColumns = computed(() => debugDataColumns(this.settings()));
  protected readonly chartData = computed(() =>
    this.view() === 'utilizationHours' ? this.extraData : this.mainData,
  );
  protected readonly chartOptions = computed(() =>
    detailChart(
      this.view(),
      this.view() === 'utilization' ? this.utilizationRows() : this.chartData().rows(),
      this.parameters(),
      this.chartSettings(),
      this.settings(),
      this.view() === 'utilization'
        ? {
            scope: this.scope(),
            stats: this.utilizationStats(),
            openDay:
              !this.configuration() && this.parameters().granularity === 'date'
                ? (date) => this.openUtilizationDay(date)
                : undefined,
          }
        : undefined,
    ),
  );
  protected readonly heatmapSource = {
    rows: () => heatmapSeries(this.chartOptions())?.data ?? [],
    error: this.mainData.error,
    loading: this.mainData.loading,
  };
  protected readonly historyLevelCount = computed(() => {
    const axis = this.chartOptions().xAxis;
    return (Array.isArray(axis) ? axis[0] : axis)?.categories?.length ?? 0;
  });
  private readonly qosControls = viewChild(QosControls);
  protected readonly qosOptions = computed(() => this.qosControls()?.options() ?? {});
  protected readonly selectedRows = computed(() =>
    selectedDetailRows(this.rows(), this.selectedRow(), this.view(), this.groupField()),
  );
  protected readonly selectedColumns = computed(() =>
    this.view() === 'utilizationHours'
      ? utilizationHoursUserColumns(this.settings())
      : usageUserColumns({ settings: this.settings(), usageView: this.parameters().usageView }),
  );
  protected readonly usageStats = computed(() =>
    detailUsageStats(this.chartData().rows(), this.rows()),
  );

  constructor() {
    this.mainData.bind(() =>
      sqlQuery(
        this.mainQuery(),
        this.qosNeedsReduction()
          ? { kind: 'idle' }
          : { kind: 'invalid', message: INVALID_PARAMETERS },
      ),
    );
    this.extraData.bind(() => sqlQuery(this.extraQuery(), { kind: 'idle' }));
    this.comparisonData.bind(() => {
      const start = this.comparisonDate();
      if (!start) return { kind: 'idle' };
      const end = parseDate(start);
      if (!end) return { kind: 'invalid', message: 'Choose a valid comparison date.' };
      end.setDate(end.getDate() + this.comparisonDays() - 1);
      return sqlQuery(
        utilizationQuery(
          this.scope(),
          this.row(),
          'scatter',
          {
            ...this.parameters(),
            start,
            end: formatSqlDate(end),
          },
          false,
        ),
        { kind: 'invalid', message: 'Choose a valid comparison date.' },
      );
    });
    registerReportRefresh(
      {
        loading: () => this.mainData.loading() || this.extraData.loading(),
        lastUpdated: () =>
          combinedLastUpdated(
            this.extraQuery() ? [this.mainData, this.extraData] : [this.mainData],
          ),
      },
      () => this.refresh(),
      () => this.statusControls(),
    );
  }

  private detailSql(extraReport: boolean): string | null {
    const configuration = this.configuration();
    const view = this.view();
    const parameters = this.parameters();
    return configuration
      ? configurationDetailQuery(
          view,
          configuration,
          parameters,
          extraReport,
          this.mainData.userId(),
        )
      : detailQuery(view, this.row(), parameters, extraReport, this.scope());
  }
  private statusControls(): ReportControls {
    const view = this.view();
    const showTimes =
      this.reportInfo().times &&
      (view !== 'checkoutUser' || this.parameters().checkoutView === 'time') &&
      (view !== 'qos' || this.parameters().businessHours);
    const hours = ['month', 'hours', 'date'].includes(view);
    const percentile = view === 'history';
    const duration = view === 'longDuration';
    return {
      dates: {
        value: () => ({ start: this.parameters().start, end: this.parameters().end }),
        set: (dates) => {
          this.selectedRow.set(null);
          this.parameters.update((reportOptions) => ({ ...reportOptions, ...dates }));
        },
      },
      ...(showTimes
        ? {
            times: {
              value: () => ({
                startTime: this.parameters().startTime,
                endTime: this.parameters().endTime,
              }),
              set: (times) =>
                this.parameters.update((reportOptions) => ({ ...reportOptions, ...times })),
            },
          }
        : {}),
      ...(hours || percentile || duration
        ? {
            parameters: {
              value: () => ({
                ...(hours ? { usageHours: this.parameters().workingHours } : {}),
                ...(percentile ? { percentile: this.chartSettings().percentile } : {}),
                ...(duration ? { longDuration: this.parameters().workingHours } : {}),
              }),
              set: (values) => {
                if (values.usageHours !== undefined || values.longDuration !== undefined)
                  this.parameters.update((reportOptions) => ({
                    ...reportOptions,
                    workingHours: values.longDuration ?? values.usageHours!,
                  }));
                if (values.percentile !== undefined)
                  this.changeChart('percentile', values.percentile);
              },
            },
          }
        : {}),
    };
  }
  protected changeSelect<K extends DetailSelectField>(option: K, value: string): void {
    if (isOption(DETAIL_CHOICES[option], value)) this.change(option, value);
  }
  protected setLayout(value: string): void {
    if (value === 'grid' || value === 'chart' || value === 'split') this.layout.set(value);
  }
  protected setQosReduction(value: number): void {
    this.change('reduction', value);
    this.qosReductionConfirmed.set(true);
  }
  protected selectUtilizationPeriod(period: UtilizationPeriod): void {
    if (period !== 'scatter') {
      this.change('granularity', period);
      return;
    }
    const { start, end, startTime, endTime } = this.parameters();
    const row = this.row();
    this.tabs?.openComponent(
      { mainMenuName: row.lic_name || row.lic, subMenuName: 'Scatter' },
      LicenseDetail,
      {
        view: 'utilization',
        row,
        scope: this.scope(),
        range: this.range(),
        settings: this.settings(),
        inheritRange: this.inheritRange(),
        scatterWindow: { start, end, startTime, endTime },
      },
    );
  }
  protected selectUtilizationPlot(mode: string): void {
    if (mode === 'value' || mode === 'percentage')
      this.chartSettings.update((settings) => ({
        ...settings,
        percentage: mode === 'percentage',
        visible: settings.visible.includes('ISSUED')
          ? settings.visible
          : [...settings.visible, 'ISSUED'],
      }));
  }
  protected setUtilizationRows(rows: LicenseRecord[]): void {
    this.gridDisplay.set({ source: this.gridRows(), rows });
  }
  private openUtilizationDay(value: string): void {
    const date = parseDate(value);
    const dialog = this.comparisonDialog()?.nativeElement;
    if (!date || !dialog) return;
    this.comparisonDays.set(3);
    this.comparisonDate.set(formatSqlDate(date));
    dialog.showModal();
  }
  protected changeComparisonDays(value: string): void {
    if (value && Number.isFinite(Number(value)))
      this.comparisonDays.set(Math.max(1, Math.min(10, Math.trunc(Number(value)))));
  }
  protected change<K extends keyof DetailParameters>(
    optionName: K,
    value: DetailParameters[K],
  ): void {
    this.selectedRow.set(null);
    if (optionName === 'usageView') this.groupField.set('');
    this.parameters.update((reportOptions) => ({ ...reportOptions, [optionName]: value }));
  }
  protected changeChart<K extends keyof DetailChartOptions>(
    optionName: K,
    value: DetailChartOptions[K],
  ): void {
    if (typeof value === 'number' && !Number.isFinite(value)) return;
    if (optionName === 'percentile' && (Number(value) < 0 || Number(value) > 100)) return;
    this.chartSettings.update((chartOptions) => ({ ...chartOptions, [optionName]: value }));
  }
  protected toggleSeries(seriesId: UtilizationSeriesId): void {
    const visibleSeries = this.chartSettings().visible;
    this.changeChart(
      'visible',
      visibleSeries.includes(seriesId)
        ? visibleSeries.filter((item) => item !== seriesId)
        : [...visibleSeries, seriesId],
    );
  }
  protected selectRow(row: LicenseRecord): void {
    if (this.view() === 'usage' && row['user_id']) {
      this.selectedUser.set(String(row['user_id']));
      this.change('usageView', 'daywise');
    } else if (this.view() === 'debugData' || this.groupField()) this.selectedRow.set(row);
  }
  protected refresh(refreshExtraReport = false): void {
    if (refreshExtraReport) {
      this.extraData.refresh();
      return;
    }
    this.mainData.refresh();
    if (this.extraQuery()) this.extraData.refresh();
  }
}
