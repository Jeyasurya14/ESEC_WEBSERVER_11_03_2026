import { organizationRow, reportSettings } from '../../../../testing/report-fixtures';
import { describe, expect, it } from 'vitest';

import { ALL_DRILLDOWN_DESCRIPTORS } from './drilldown-registry';
import type { LicenseActionId } from './license-actions';
import type { LicenseScope } from '../shared/grouped-reports';

const fixtureRow = organizationRow({ server: 'srv', lic: 'CAD', lic_name: 'CAD Feature', sw: 'CAD' });
const fixtureTile = { title: 'CAD', row: fixtureRow, percent: 72, stats: [] };
const fixtureRange = {
  startDate: new Date(2026, 10, 1),
  endDate: new Date(2026, 10, 15),
  workingDaysOnly: true,
};
const fixtureSettings = reportSettings({
  lowBelow: 60,
  highFrom: 80,
  workingHoursPerDay: 7,
  divisionLabel: 'Division',
  departmentLabel: 'Department',
});

const SCOPES: readonly LicenseScope[] = ['organization', 'division', 'department', 'group'];
const INHERIT_RANGE: readonly (boolean | undefined)[] = [undefined, false, true];

describe('ALL_DRILLDOWN_DESCRIPTORS', () => {
  it('has at most one descriptor matching any (scope, configuration, inheritRange, id)', () => {
    const allIds: LicenseActionId[] = [
      ...new Set(ALL_DRILLDOWN_DESCRIPTORS.flatMap((descriptor) => descriptor.ids)),
    ];
    for (const scope of SCOPES) {
      for (const configuration of [undefined, 'Some Config']) {
        for (const inheritRange of INHERIT_RANGE) {
          for (const id of allIds) {
            const context = {
              scope,
              tile: fixtureTile,
              rows: [fixtureRow],
              range: fixtureRange,
              settings: fixtureSettings,
              configuration,
              inheritRange,
              id,
            };
            const matching = ALL_DRILLDOWN_DESCRIPTORS.filter(
              (descriptor) => descriptor.ids.includes(id) && descriptor.matches(context),
            );
            expect(
              matching.length,
              `expected at most one descriptor to match (scope=${scope}, configuration=${configuration}, inheritRange=${inheritRange}, id=${id}), got ${matching.length}`,
            ).toBeLessThanOrEqual(1);
          }
        }
      }
    }
  });
});
