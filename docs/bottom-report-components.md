# License bottom reports

Choose a view in the bottom bar, then open it from a Software, Feature, or Configuration cell.
Bundle uses the loaded rows and opens directly. The loader passes the selected identity and date
range to the workspace tab. Dashboard Configuration has its own actions and procedure names.

## Where to make changes

Start in `src/app/reports/license/bottom-reports/`.

| Tab                     | Folder                                        | What you can edit there                                          |
| ----------------------- | --------------------------------------------- | ---------------------------------------------------------------- |
| Summary                 | `summary/`                                    | Indicator columns, chart series, and the five summary queries    |
| Utilization             | `utilization/`                                | Grid columns, periods, statistics, and charts                    |
| History                 | `history/`                                    | Chart, reduction, percentile, and point totals                   |
| QOS                     | `qos/`                                        | Reduction, distribution, and extrapolation                       |
| Heatmap                 | `heatmap/`                                    | Hourly query and chart options                                   |
| Month                   | `month/`                                      | Monthly columns and query                                        |
| Date                    | `date/`                                       | Daily columns and query                                          |
| Hours                   | `hours/`                                      | Date and month columns and queries                               |
| Usage                   | `usage/`                                      | Usage columns and summary, daywise, and session queries          |
| Utilization and Hours   | `utilization-hours/`                          | User and grouped columns, grid query, and chart query            |
| Checkout User           | `checkout-user/`                              | Session columns and date or time queries                         |
| Checkout Count          | `checkout-count/`                             | Date, issued quantity, and checkout count                        |
| Long Duration           | `long-duration/`                              | Session columns and duration query                               |
| Denial                  | `denial/`                                     | Denial codes, reason, and query                                  |
| Borrow                  | `borrow/`                                     | Borrowed sessions and query                                      |
| Divn, Dept, Reservation | `../division/`, `../department/`, `../group/` | The same screens used by the sidebar, scoped to the selected row |
| Asset Info              | `asset-info/`                                 | Asset, version, and utilization columns                          |
| Debug Data              | `debug-data/`                                 | Event columns and feature and session queries                    |
| Bundle                  | `bundle/`                                     | Bundle matrix and comparison grid                                |

The `detail/` folder contains the shared workspace layout, date and time controls, request
validation, and grid rendering. `detail/detail-reports.ts` maps each view ID to its report file.
`license-actions.ts` controls labels, order, and where an action appears.
`license-drilldown-loader.ts` opens the destination and passes the selected row to it.

## Edit a grid column

Open the report's `*-columns.ts` file and edit its array. For example, the Date grid defines
these fields with the same helpers used by Organization.

```ts
dateColumn('date', 'Date'),
textColumn('li_holi', 'Holiday'),
numberColumn('qty_i', 'Issued'),
columnGroup('Day Peak', [
  numberColumn('qty_dp', 'Qty'),
  percentColumn('p_dp', '%', limits),
]),
```

The first argument is the field returned by the procedure. The second is the visible label.
Pass options such as `{ width: 110, pinned: 'left' }` to set the layout. Each bottom grid uses
only the fields declared in its column file. Add a field to show it, move its declaration to
reorder it, or remove its declaration to remove it from the grid. Use `hide: true` to keep a
field available in the Columns panel. Usage Matrix builds its hour columns from the grouping
selected in the report. Bundle creates a column group for each selected bundle.

In `debug-data/debug-data-columns.ts`, edit `debugDataColumns()` to change the
User ID, User Name, Computer, or other event columns in both the main and session grids.
For Organization Summary, use
`summary/summary-columns.ts`. The Organization grid itself uses
`../organization/organization.data.ts`.

## Add a bottom grid report

1. Create a folder named for the tab. Copy the structure of `date/date-columns.ts` and
   `date/date-report.ts`. Give the new report its own column list and query.
2. Add one entry in `detail/detail-reports.ts` so the workspace can find it.
3. Add the label and place the view ID in the appropriate list in `license-actions.ts`.
4. Run the detail query and component tests to verify the procedure arguments and check the
   result by opening the tab from a grid cell.

Use `ReportData` for requests and `DataGrid` or `ReportChart` for rendering. When a report needs
its own controls, put them in the report folder. `history/history-controls.ts` is an example.

## Highcharts rendering and cleanup

Heatmaps in Organization and scoped reports use `shared/heatmap/heatmap-options.ts`. The builder owns date/hour axes, metric selection, percentage colors, range/zero visibility and Issued/Used labels. Hidden cells keep their axis positions; malformed dates, hours and non-finite values are excluded. Gauges use the shared `Gauge` component and `gaugeChartOptions`, with safe values and a labeled readout. All chart surfaces are white.

`provideHighchartsCharts` loads the official gauge, heatmap, accessibility and export modules once. The inactive AG Charts grid integration and its direct dependency were removed. AG Grid remains the table renderer. Unreachable legacy chart builders, obsolete report-query/analysis copies and the unused ReportGrid wrapper were removed with their redundant tests; active query, analytics and component tests remain.

## Gauge visibility and company heatmap layout

Gauge tiles initialize their Highcharts dial when they enter the viewport, including when a hidden workspace tab becomes visible. Each dial has an explicit 168px chart height and a pane that fits inside it. Tile-level `content-visibility` was removed so chart measurements do not depend on skipped browser layout. Offscreen tiles defer Highcharts creation through IntersectionObserver.

Heatmaps retain Highcharts and now use the company matrix presentation: 24 hour columns with a dark header, chronological date rows, 23px percentage rows or 40px Used/Issued rows, cell borders, percentages always visible, two-line quantity/percentage labels and pink holiday dates. `holi_date` is recognized by working-day filtering. `HeatmapControls` provides Peak/Average radio buttons, Used/Issued checkboxes, seven configurable color-band buttons and date sorting for both Organization and scoped reports. Color-band and display controls reuse loaded data. The matrix scrolls instead of shrinking a month of cells into a small chart.

## Bounded gauge rendering and isolated matrix headers

Gauge reports use the reusable `shared/gauge/gauge-grid.ts` scrolling grid. A full-height spacer preserves access to every filtered record while only the visible rows and one buffer row on each side are mounted. Columns adapt to the viewport width; fixed-height cards keep scrolling positions predictable. Filtering resets the scroll position to the top. There are no page controls. Dials are created when visible and destroyed again when scrolled away or when their workspace tab is hidden; the observer stays attached until component destruction. Resize observers and pending scroll frames are released on destruction. Number formatting reuses one Intl formatter instead of constructing it for every statistic. The large-report regression scrolls through 3,000 records, reaches the final gauge and checks that the mounted card count stays bounded.

`shared/heatmap/heatmap-chart.ts` owns one isolated scroll region containing a native sticky Date/hour header and the Highcharts cells. Highcharts floating scroll overlays and the custom SVG header were removed from the live matrix. Header and body share the same column widths, while filters remain outside the scroll region. Image exports restore hour-axis labels in the exported chart.
