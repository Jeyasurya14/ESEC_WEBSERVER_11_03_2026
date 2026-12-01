import { describe, expect, it } from 'vitest';
import { organizationRow } from '../../../../../testing/report-fixtures';
import { literal } from '../../../../core/utils/data';
import { utilizationChart, utilizationComparisonChart } from './utilization-chart';
import {
  utilizationDates,
  utilizationLabel,
  utilizationQuery,
  utilizationStatistics,
} from './utilization-data';

const rows = [
  { date: '2026-11-08', holi_date: 'Y', qty_dp: 0, qty_da: 99, qty_wp: 0 },
  {
    date: '2026-11-09',
    qty_dp: '5',
    p_dp: 50,
    qty_da: 0,
    p_da: 0,
    qty_wp: 2,
    p_wp: 20,
    qty_i: 10,
    qty_r: 6,
    c_user: 3,
    p_c_user: 30,
  },
  {
    date: '2026-11-10',
    qty_dp: 10,
    p_dp: 80,
    qty_da: 4,
    p_da: 40,
    qty_wp: 0,
    qty_i: 12,
    qty_r: 7,
    c_user: 9,
    p_c_user: 75,
  },
  {
    date: '2026-11-11',
    qty_dp: 10,
    p_dp: 90,
    qty_da: 6,
    p_da: 60,
    qty_wp: 4,
    p_wp: 40,
    qty_i: 11,
    qty_r: 7,
    c_user: 4,
    p_c_user: 36,
  },
];
const settings = {
  percentage: false,
  visible: literal(['DP', 'DPM', 'USER', 'ISSUED']),
  labels: true,
  overlap: false,
};
const window = { start: '2026-02-09', end: '2026-05-12', startTime: '10:00', endTime: '17:00' };
const row = organizationRow({
  server: 'srv',
  lic: 'CAD',
  divn: 'D1',
  dept: 'Design',
  g_type: 'Team',
  g_name: 'CAD Group',
});

describe('Company Utilization report rules', () => {
  it('uses nonzero day and work populations and the company threshold count', () => {
    const stats = utilizationStatistics(rows);
    expect([stats.day, stats.work]).toEqual([3, 2]);
    expect(utilizationLabel('DP', stats.metrics.get('DP'))).toBe('DP 10 (90%) [2/3 => 66.7%]');
    expect(utilizationLabel('DPM', stats.metrics.get('DPM'))).toBe(
      'DPM 8.3 (73.3%) [2/3 => 66.7%]',
    );
    expect(utilizationLabel('DAM', stats.metrics.get('DAM'))).toBe('DAM 3.3 (50%) [2/3 => 66.7%]');
    expect(utilizationLabel('WPM', stats.metrics.get('WPM'))).toBe('WPM 3 (30%) [1/2 => 50.0%]');
    expect(utilizationLabel('DP', utilizationStatistics([]).metrics.get('DP'))).toBe('DP');
  });

  it('uses flat mean lines, reserved capacity for groups and distinct users in both plot modes', () => {
    const stats = utilizationStatistics(rows);
    const value = utilizationChart(rows, 'date', 'group', settings, stats);
    expect(value.series).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'DPM', type: 'line', data: [8.3, 8.3, 8.3, 8.3] }),
        expect.objectContaining({ id: 'ISSUED', name: 'RESERVED', data: [null, 6, 7, 7] }),
        expect.objectContaining({ id: 'USER', data: [null, 3, 9, 4] }),
      ]),
    );
    const percent = utilizationChart(
      rows,
      'month',
      'group',
      { ...settings, percentage: true },
      stats,
    );
    expect(percent.series).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'DP', type: 'column', data: [null, 50, 80, 90] }),
        expect.objectContaining({ id: 'USER', data: [null, 30, 75, 36] }),
        expect.objectContaining({ id: 'DPM', data: [73.3, 73.3, 73.3, 73.3] }),
      ]),
    );
    expect(percent.series?.some((series) => series.id === 'ISSUED')).toBe(false);
  });

  it('aligns period boundaries and passes the selected scope and time window', () => {
    expect(utilizationDates('week', window)).toEqual({ start: '2026-02-08', end: '2026-05-16' });
    expect(utilizationDates('month', window)).toEqual({ start: '2026-02-01', end: '2026-05-31' });
    expect(utilizationDates('qtr', window)).toEqual({ start: '2026-01-01', end: '2026-06-30' });
    expect(utilizationDates('year', window)).toEqual({ start: '2026-01-01', end: '2026-12-31' });
    expect(utilizationQuery('department', row, 'week', window, false)).toBe(
      "call esms_m.r_department_utilization_week('srv','CAD','D1','Design','2026-02-08','2026-05-16','10:00','17:00');",
    );
    expect(utilizationQuery('division', row, 'date', window, false)).toBe(
      "call esms_m.r_division_utilization_date('srv','CAD','D1','2026-02-09','2026-05-12','10:00','17:00');",
    );
    expect(utilizationQuery('group', row, 'scatter', window, true)).toBe(
      "call esms_m.r_group_utilization_scatter('srv','CAD','Team','CAD Group','2026-02-09','2026-05-12','n');",
    );
    expect(utilizationQuery('group', row, 'scatter', window, false, true)).toBe(
      "call esms_m.r_group_utilization_scatter_avg('srv','CAD','Team','CAD Group','2026-02-09','2026-05-12','10:00','17:00','y');",
    );
  });

  it('plots scatter against clock minutes and groups daily comparisons by date and time', () => {
    const points = [
      {
        c_date: '2026-11-09',
        c_time: '10:30:00',
        qty_u: 5,
        p_qty_u: 50,
        qty_i: 10,
        qty_r: 6,
        qty_dp: 5,
        holi_date: 'N',
      },
      {
        c_date: '2026-11-10',
        c_time: '11:45:00',
        qty_u: 8,
        p_qty_u: 80,
        qty_i: 10,
        qty_r: 9,
        qty_dp: 8,
        holi_date: 'Y',
      },
    ];
    const stats = utilizationStatistics(points, { qty_dp: 8, p_dp: 80 });
    const scatter = utilizationChart(points, 'scatter', 'organization', settings, stats);
    expect(scatter.series?.[0]).toMatchObject({ name: 'Utilization', data: [[630, 5]] });
    expect(scatter.series?.[1]).toMatchObject({ name: 'Holiday', data: [[705, 8]] });
    expect(scatter.yAxis).toMatchObject({ plotLines: [expect.objectContaining({ value: 8 })] });
    expect(utilizationComparisonChart(points, 'group').series).toMatchObject([
      { name: '09-Nov-2026', data: [5, null] },
      { name: '10-Nov-2026 (Holiday)', data: [null, 8] },
      { name: 'Reserved', data: [6, 9] },
    ]);
  });
});
