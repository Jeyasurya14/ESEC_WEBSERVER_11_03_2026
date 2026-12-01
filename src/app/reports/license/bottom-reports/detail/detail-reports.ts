import { utilizationReport } from '../utilization/utilization-report';
import { historyReport } from '../history/history-report';
import { qosReport } from '../qos/qos-report';
import { heatmapReport } from '../heatmap/heatmap-report';
import { monthReport } from '../month/month-report';
import { dateReport } from '../date/date-report';
import { hoursReport } from '../hours/hours-report';
import { usageReport } from '../usage/usage-report';
import { utilizationHoursReport } from '../utilization-hours/utilization-hours-report';
import { checkoutUserReport } from '../checkout-user/checkout-user-report';
import { checkoutCountReport } from '../checkout-count/checkout-count-report';
import { longDurationReport } from '../long-duration/long-duration-report';
import { denialReport } from '../denial/denial-report';
import { borrowReport } from '../borrow/borrow-report';
import { assetInfoReport } from '../asset-info/asset-info-report';
import { debugDataReport } from '../debug-data/debug-data-report';

export const DETAIL_REPORTS = {
  utilization: utilizationReport,
  history: historyReport,
  qos: qosReport,
  heatmap: heatmapReport,
  month: monthReport,
  date: dateReport,
  hours: hoursReport,
  usage: usageReport,
  utilizationHours: utilizationHoursReport,
  checkoutUser: checkoutUserReport,
  checkoutCount: checkoutCountReport,
  longDuration: longDurationReport,
  denial: denialReport,
  borrow: borrowReport,
  assetInfo: assetInfoReport,
  debugData: debugDataReport,
};

export type DetailView = keyof typeof DETAIL_REPORTS;
