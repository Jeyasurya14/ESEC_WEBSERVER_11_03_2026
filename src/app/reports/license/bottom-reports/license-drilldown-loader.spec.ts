import { hasKey } from '../../../core/utils/data';
import { literal } from '../../../core/utils/data';
import { organizationRow, reportSettings } from '../../../../testing/report-fixtures';
import { reflectComponentType } from '@angular/core';
import { describe, expect, it } from 'vitest';

import { LicenseScope } from '../shared/grouped-reports';

import { CONFIGURATION_ACTIONS, LICENSE_ACTIONS, LicenseActionId } from './license-actions';
import { LicenseDrilldownContext, loadLicenseDrilldown } from './license-drilldown-loader';

const row = organizationRow({
  server: 'srv',
  lic: 'CAD',
  divn: 'Engineering',
  dept: 'Design',
  g_type: 'Team',
  g_name: 'Alpha',
});
const context: LicenseDrilldownContext = {
  scope: 'organization',
  tile: { title: 'CAD', row, percent: 72, stats: [] },
  rows: [row],
  range: {
    startDate: new Date(2026, 10, 1),
    endDate: new Date(2026, 10, 15),
    workingDaysOnly: true,
  },
  settings: reportSettings({
    lowBelow: 60,
    highFrom: 80,
    heatmapColors: {},
    workingHoursPerDay: 7,
    divisionLabel: 'Division',
    departmentLabel: 'Department',
  }),
};

const selectors: Record<LicenseActionId, string> = {
  summary: 'app-license-summary',
  utilization: 'app-license-detail',
  history: 'app-license-detail',
  qos: 'app-license-detail',
  heatmap: 'app-license-detail',
  month: 'app-license-detail',
  date: 'app-license-detail',
  hours: 'app-license-detail',
  usage: 'app-license-detail',
  utilizationHours: 'app-license-detail',
  checkoutUser: 'app-license-detail',
  checkoutCount: 'app-license-detail',
  longDuration: 'app-license-detail',
  denial: 'app-license-detail',
  borrow: 'app-license-detail',
  division: 'app-division',
  department: 'app-license-department',
  reservation: 'app-license-group',
  assetInfo: 'app-license-detail',
  debugData: 'app-license-detail',
  bundle: 'app-license-bundle',
  member: 'app-group-details',
  compare: 'app-configuration-comparison',
  user: 'app-configuration-grid',
  percentile: 'app-configuration-grid',
};

const routes = Object.keys(LICENSE_ACTIONS)
  .filter((scope): scope is LicenseScope => hasKey(LICENSE_ACTIONS, scope))
  .flatMap((scope) =>
    LICENSE_ACTIONS[scope].map((action): [LicenseScope, LicenseActionId] => [scope, action]),
  );

describe('License bottom report destinations', () => {
  it.each(CONFIGURATION_ACTIONS)(
    'routes Configuration %s with its own identity',
    async (action) => {
      const view = await loadLicenseDrilldown(action, { ...context, configuration: 'Design' });
      expect(view?.inputs['configuration']).toBe('Design');
      const component = reflectComponentType(view!.component)!;
      expect(component.selector).toBe(selectors[action]);
      const inputNames = component.inputs.map((input) => input.propName);
      expect(Object.keys(view!.inputs).every((name) => inputNames.includes(name))).toBe(true);
    },
  );

  it('keeps the selected division and calendar range for its Department link', async () => {
    const reportRange = literal({ kind: 'month', year: 2026, month: 11 });
    const view = await loadLicenseDrilldown('department', {
      ...context,
      scope: 'division',
      reportRange,
      inheritRange: true,
    });
    expect(view?.inputs).toMatchObject({
      parentRow: row,
      parentDivision: true,
      initialRange: reportRange,
    });
  });

  it('opens the plain Department grid for division scope with inheritRange explicitly false, same as when it is unset', async () => {
    const view = await loadLicenseDrilldown('department', {
      ...context,
      scope: 'division',
      inheritRange: false,
    });
    expect(view!.inputs).toEqual({
      view: 'department',
      row,
      range: context.range,
      settings: context.settings,
      scope: 'division',
    });
  });

  it('ignores inheritRange: true at organization scope and opens the Department breakdown page without parentDivision', async () => {
    const view = await loadLicenseDrilldown('department', {
      ...context,
      scope: 'organization',
      inheritRange: true,
    });
    const component = reflectComponentType(view!.component)!;
    expect(component.selector).toBe('app-license-department');
    expect(view!.inputs).not.toHaveProperty('parentDivision');
  });

  it.each(routes)(
    'loads %s / %s with valid component input names and intact row identity',
    async (scope, action) => {
      const view = await loadLicenseDrilldown(action, { ...context, scope });
      expect(view).not.toBeNull();
      const component = reflectComponentType(view!.component)!;
      expect(component.selector).toBe(
        scope === 'organization' ||
          action === 'summary' ||
          action === 'utilization' ||
          action === 'heatmap'
          ? selectors[action]
          : 'app-group-details',
      );
      const inputNames = component.inputs.map((input) => input.propName);
      expect(Object.keys(view!.inputs).every((name) => inputNames.includes(name))).toBe(true);
      if (action === 'summary')
        expect(view!.inputs).toMatchObject({
          row,
          scope,
          settings: context.settings,
          title: 'CAD',
        });
      if (scope === 'organization' && ['division', 'department', 'reservation'].includes(action))
        expect(view!.inputs['parentRow']).toBe(row);
      else if (action !== 'summary' && action !== 'bundle') expect(view!.inputs['row']).toBe(row);
      if (component.selector === 'app-license-detail') expect(view!.inputs['view']).toBe(action);
      if (scope !== 'organization' && action !== 'summary') {
        expect(view!.inputs['scope']).toBe(scope);
        expect(view!.inputs['view']).toBe(action);
        expect(view!.inputs['settings']).toBe(context.settings);
        expect(view!.inputs['range']).toBe(context.range);
      }
    },
  );

  it.each(literal(['heatmap', 'month', 'date', 'hours', 'checkoutUser', 'longDuration']))(
    'opens %s directly with one consistent settings and context contract',
    async (action) => {
      const view = await loadLicenseDrilldown(action, context);
      expect(view!.inputs).toEqual({
        view: action,
        row,
        range: context.range,
        settings: context.settings,
      });
    },
  );

  it.each<[LicenseScope, LicenseActionId]>([
    ['division', 'history'],
    ['department', 'department'],
    ['group', 'bundle'],
    ['organization', 'member'],
  ])('rejects unsupported %s / %s even when invoked outside the toolbar', async (scope, action) => {
    expect(await loadLicenseDrilldown(action, { ...context, scope })).toBeNull();
  });

  const nonBundleActions = Object.keys(selectors)
    .filter((id): id is LicenseActionId => hasKey(selectors, id))
    .filter((id) => id !== 'bundle');

  it.each(nonBundleActions)(
    'requires a selected row for %s, except for Bundle, which requires loaded rows',
    async (action) => {
      expect(await loadLicenseDrilldown(action, { ...context, tile: null })).toBeNull();
    },
  );

  it.each(CONFIGURATION_ACTIONS)(
    'requires a selected row for Configuration %s too, even in configuration mode',
    async (action) => {
      expect(
        await loadLicenseDrilldown(action, { ...context, tile: null, configuration: 'Design' }),
      ).toBeNull();
    },
  );

  it('requires loaded rows for Bundle instead of a selected row', async () => {
    expect(await loadLicenseDrilldown('bundle', { ...context, tile: null })).not.toBeNull();
    expect(await loadLicenseDrilldown('bundle', { ...context, rows: [] })).toBeNull();
  });
});
