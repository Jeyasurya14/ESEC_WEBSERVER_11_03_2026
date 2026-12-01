import {
  validReportDates,
  validReportTimes,
} from '../../../../shared/report-state/report-controls';
import { utilizationDates } from '../utilization/utilization-data';
import { validDetailParameters, type DetailParameters } from '../detail/detail-request';
import type { DetailView } from '../detail/detail-reports';
import { configurationCall } from './configuration-queries';

export function configurationDetailQuery(
  view: DetailView,
  configuration: string,
  parameters: DetailParameters,
  extraReport: boolean,
  userId = '',
): string | null {
  if (!validReportDates(parameters)) return null;
  const args = [configuration, parameters.start, parameters.end];
  if (view === 'month') {
    if (extraReport || !userId) return null;
    let group = configuration;
    if (group === 'Primary Feature') group = 'pri';
    if (group === 'All Feature') group = 'all';
    return configurationCall('license_month', [
      userId,
      parameters.start,
      parameters.end,
      group,
      parameters.workingDays ? 'n' : 'y',
    ]);
  }
  if (view === 'heatmap') return extraReport ? null : configurationCall('utilization_hour', args);
  if (view === 'utilization') {
    const { granularity, startTime, endTime } = parameters;
    if (extraReport || granularity === 'scatter' || !validReportTimes(parameters)) return null;
    const { start, end } = utilizationDates(granularity, parameters);
    return configurationCall(`utilization_${granularity}`, [
      configuration,
      start,
      end,
      startTime,
      endTime,
    ]);
  }
  if (!validDetailParameters(parameters)) return null;
  if (view === 'utilizationHours') return configurationHoursCall(args, parameters, extraReport);
  return extraReport ? null : configurationGridCall(view, args, parameters);
}

function configurationHoursCall(
  args: string[],
  parameters: DetailParameters,
  extraReport: boolean,
): string {
  const holiday = parameters.workingDays ? 'N' : 'Y';
  if (!extraReport) return configurationCall('usage_utilization_date_2', [...args, holiday]);
  const period = parameters.granularity === 'month' ? 'month' : 'date';
  return configurationCall(`usage_utilization_${period}_1`, [
    ...args,
    parameters.businessHours ? 'W' : '',
    holiday,
  ]);
}

function configurationGridCall(
  view: DetailView,
  args: string[],
  parameters: DetailParameters,
): string | null {
  switch (view) {
    case 'usage':
      if (parameters.usageView === 'daywise') return configurationCall('usage_1', args);
      if (parameters.usageView === 'session') return configurationCall('usage_2', args);
      return configurationCall('usage', [...args, parameters.workingDays ? '' : 'Y']);
    case 'checkoutUser':
      return parameters.checkoutView === 'time'
        ? configurationCall('checkout_list_date_time', [
            ...args,
            parameters.startTime,
            parameters.endTime,
          ])
        : configurationCall('checkout_list_date', args);
    case 'longDuration':
      return configurationCall('checkout_list_duration', [...args, parameters.workingHours]);
    case 'denial':
    case 'borrow':
      return configurationCall(view, args);
    default:
      return null;
  }
}
