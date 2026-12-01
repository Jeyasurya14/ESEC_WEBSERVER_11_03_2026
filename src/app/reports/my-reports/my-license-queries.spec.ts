import { describe, expect, it } from 'vitest';
import { myLicenseReportCall } from './my-license-queries';

describe('My Reports query contracts', () => {
  it('keeps the user and feature collection in personal report calls', () => {
    expect(
      myLicenseReportCall('Server', "o'brien", { kind: 'days', days: '30' }, 'Primary Feature'),
    ).toBe("call esms_m.r_my_group_server_grid('o''brien','30','pri');");
    expect(myLicenseReportCall('Group', 'jane', { kind: 'year', year: 2026 }, 'My Group')).toBe(
      "call esms_m.r_my_group_grp_grid_year('jane','2026','My Group');",
    );
    expect(
      myLicenseReportCall('Server', '', { kind: 'days', days: '30' }, 'All Feature'),
    ).toBeNull();
    expect(
      myLicenseReportCall('Unknown', 'jane', { kind: 'days', days: '30' }, 'All Feature'),
    ).toBeNull();
  });

  it('uses the different Division prefixes for month and quarter', () => {
    expect(
      myLicenseReportCall(
        'Division',
        'jane',
        { kind: 'month', month: 11, year: 2026 },
        'All Feature',
      ),
    ).toBe("call esms_m.r_my_group_divn_month_year('jane','11','2026','all');");
    expect(
      myLicenseReportCall(
        'Division',
        'jane',
        { kind: 'quarter', quarter: 4, year: 2026 },
        'All Feature',
      ),
    ).toBe("call esms_m.r_my_group_divn_qtr_year('jane','4','2026','all');");
    expect(
      myLicenseReportCall('Division', 'jane', { kind: 'year', year: 2026 }, 'All Feature'),
    ).toBe("call esms_m.r_my_group_divn_grid_year('jane','2026','all');");
  });
});
