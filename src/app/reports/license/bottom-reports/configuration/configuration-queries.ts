import { sqlString } from '../../../../core/api/api.service';
import { literal } from '../../../../core/utils/data';
import { toNumber } from '../../../../shared/grid/columns';
import { percentile } from '../../../../shared/utils/percentile';
import type { LicenseRecord } from '../../shared/report-helpers';
import type { UtilizationPeriod, UtilizationWindow } from '../utilization/utilization-data';

export const CONFIGURATION_PERIODS = literal(['date', 'week', 'month', 'qtr', 'year']);
export type ConfigurationPeriod = Exclude<UtilizationPeriod, 'scatter'>;
export type PercentileGrouping = 'p' | 'c';

export function configurationCall(procedure: string, args: (string | number)[]): string {
  return `call esms_m.r_configuration_dashboard_${procedure}(${args.map((arg) => sqlString(String(arg))).join(',')});`;
}

export function configurationServerCall(
  period: ConfigurationPeriod,
  window: UtilizationWindow,
  server: string,
  license: string,
): string {
  return configurationCall(`server_${period}`, [
    server,
    license,
    window.start,
    window.end,
    window.startTime,
    window.endTime,
  ]);
}

function percentileKey(row: LicenseRecord, grouping: PercentileGrouping): string {
  return JSON.stringify(grouping === 'p' ? [row['lic_name']] : [row['lic_name'], row['server']]);
}

export function configurationPercentileRows(
  rows: LicenseRecord[],
  issued: LicenseRecord[],
  grouping: PercentileGrouping,
  rank: number,
): LicenseRecord[] {
  const groups = new Map<string, { identity: LicenseRecord; peaks: number[] }>();
  for (const row of rows) {
    const key = percentileKey(row, grouping);
    let group = groups.get(key);
    if (!group) {
      group = {
        identity:
          grouping === 'p'
            ? { lic_name: row['lic_name'] }
            : { lic_name: row['lic_name'], server: row['server'] },
        peaks: [],
      };
      groups.set(key, group);
    }
    group.peaks.push(toNumber(row['qty_dp']) ?? 0);
  }

  const issuedByKey = new Map(issued.map((row) => [percentileKey(row, grouping), row]));
  return Array.from(groups, ([key, { identity, peaks }]) => {
    const positive = peaks.filter((peak) => peak > 0);
    const value = percentile(positive, rank);
    const max = peaks.reduce((highest, peak) => Math.max(highest, peak), peaks[0]);
    const latest = issuedByKey.get(key);
    return {
      ...identity,
      l_qty_i: latest?.['l_qty_i'],
      expiry: latest?.['expiry'],
      status: latest?.['status'],
      dp: max,
      nod: peaks.length,
      nod_dp: peaks.filter((peak) => peak === max).length,
      percentile_dp: value,
      nod_percentile_dp: positive.filter((peak) => peak >= value).length,
    };
  });
}
