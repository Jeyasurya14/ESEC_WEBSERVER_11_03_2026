import { ReportSettings } from '../../../../shared/report-state/report-settings.service';
import { LicenseScope } from '../../shared/grouped-reports';
import { OrganizationTile } from '../../organization/organization.data';
import type { DrilldownDescriptor, LicenseDrilldownView } from '../drilldown-descriptor';
import { CONFIGURATION_ACTIONS, LICENSE_ACTIONS } from '../license-actions';

async function loadSummaryView(
  tile: OrganizationTile,
  scope: LicenseScope,
  settings: ReportSettings,
  configuration?: string,
): Promise<LicenseDrilldownView> {
  return {
    component: (await import('../summary/license-summary')).LicenseSummary,
    inputs: {
      row: tile.row,
      title: tile.title,
      scope,
      settings,
      ...(configuration ? { configuration } : {}),
    },
  };
}

export const detailDrilldown: DrilldownDescriptor = {
  ids: [
    'summary',
    'utilization',
    'history',
    'qos',
    'heatmap',
    'month',
    'date',
    'hours',
    'usage',
    'utilizationHours',
    'checkoutUser',
    'checkoutCount',
    'longDuration',
    'denial',
    'borrow',
    'assetInfo',
    'debugData',
    'member',
    // 'department' is also a plain GroupDetails grid view (division_groups_department_grid)
    // reached at division scope without inheritRange; the full Department drilldown page
    // (departmentDrilldown) owns the 'department' id for organization scope / inheritRange.
    'department',
  ],
  // No single `label`: this multi-id descriptor covers many actions; LABELS in
  // license-actions.ts remains the permanent source of display text.
  scopes: ['organization', 'division', 'department', 'group', 'configuration'],
  matches: (context) => {
    if (!context.tile) return false;
    if (
      context.id === 'department' &&
      (context.scope === 'organization' || context.inheritRange === true)
    ) {
      return false; // owned by departmentDrilldown in that case
    }
    const allowed: readonly string[] = context.configuration
      ? CONFIGURATION_ACTIONS
      : LICENSE_ACTIONS[context.scope];
    return allowed.includes(context.id);
  },
  load: async (context) => {
    const { id, tile, scope, range, settings, configuration, inheritRange } = context;
    if (id === 'summary') return loadSummaryView(tile!, scope, settings, configuration);
    const inputs = {
      view: id,
      row: tile!.row,
      range,
      settings,
      ...(configuration ? { configuration } : {}),
      ...(inheritRange ? { inheritRange } : {}),
    };
    const scopedInputs = { ...inputs, scope };
    if (scope === 'organization' || id === 'utilization' || id === 'heatmap') {
      return {
        component: (await import('./license-detail')).LicenseDetail,
        inputs: scope === 'organization' ? inputs : scopedInputs,
      };
    }
    return {
      component: (await import('../group-details/group-details')).GroupDetails,
      inputs: scopedInputs,
    };
  },
};
