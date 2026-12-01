import { describe, expect, it } from 'vitest';
import { dashboardConfigurationCall, dashboardScopeCall } from './dashboard-queries';

describe('Company Dashboard query contracts', () => {
  it('uses the Configuration procedure for each range type', () => {
    expect(dashboardConfigurationCall({ kind: 'days', days: '30' })).toBe(
      "call esms_m.r_configuration_dashboard_detail('30');",
    );
    expect(dashboardConfigurationCall({ kind: 'month', month: 11, year: 2026 })).toBe(
      "call esms_m.r_configuration_dashboard_detail_month_year('11','2026');",
    );
    expect(dashboardConfigurationCall({ kind: 'quarter', quarter: 4, year: 2026 })).toBe(
      "call esms_m.r_configuration_dashboard_detail_qtr_year('4','2026');",
    );
    expect(dashboardConfigurationCall({ kind: 'year', year: 2026 })).toBe(
      "call esms_m.r_configuration_dashboard_detail_year('2026');",
    );
  });

  it('requires a valid selection and keeps Division and Department calls scoped', () => {
    expect(dashboardScopeCall('division', 'jane', '2026-13', 'D1', 'All Feature')).toBeNull();
    expect(dashboardScopeCall('department', 'jane', '2026-11', '', 'All Feature')).toBeNull();
    expect(dashboardScopeCall('division', "o'brien", '2026-11', 'D1', 'Primary Feature')).toBe(
      "call esms_m.r_dashboard_division('o''brien','11','2026','D1','pri');",
    );
    expect(dashboardScopeCall('department', 'jane', '2026-11', 'Design', 'My Collection')).toBe(
      "call esms_m.r_dashboard_department('jane','11','2026','Design','My Collection');",
    );
  });
});
