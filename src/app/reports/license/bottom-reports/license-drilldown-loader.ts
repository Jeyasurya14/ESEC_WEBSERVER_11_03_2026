import { InjectionToken, Type } from '@angular/core';
import { hasKey } from '../../../core/utils/data';
import { ReportRange } from '../../../shared/filters/range-filter';
import { ReportSettings } from '../../../shared/report-state/report-settings.service';
import { LicenseScope } from '../shared/grouped-reports';
import { OrganizationRow, OrganizationTile } from '../organization/organization.data';
import { DrilldownRange } from './drilldown-range';
import { CONFIGURATION_ACTIONS, LICENSE_ACTIONS, LicenseActionId } from './license-actions';

export interface LicenseDrilldownContext {
  scope: LicenseScope;
  tile: OrganizationTile | null;
  rows: OrganizationRow[];
  range: DrilldownRange;
  settings: ReportSettings;
  reportRange?: ReportRange;
  configuration?: string;
  inheritRange?: boolean;
}

export interface LicenseDrilldownView {
  component: Type<unknown>;
  inputs: Record<string, unknown>;
}

export type LicenseDrilldownLoader = (
  action: LicenseActionId,
  context: LicenseDrilldownContext,
) => Promise<LicenseDrilldownView | null>;

const BREAKDOWN_REPORTS = {
  division: {
    label: 'Division',
    load: async () => (await import('../division/division')).Division,
  },
  department: {
    label: 'Department',
    load: async () => (await import('../department/department')).Department,
  },
  reservation: { label: 'Group', load: async () => (await import('../group/group')).Group },
};

export const loadLicenseDrilldown: LicenseDrilldownLoader = async (action, context) => {
  const { scope, tile, rows, range, settings, configuration, inheritRange } = context;
  const supported = configuration ? CONFIGURATION_ACTIONS : LICENSE_ACTIONS[scope];
  const view = supported.find((id) => id === action);
  if (!view) return null;

  if (view === 'bundle') {
    if (!rows.length) return null;
    return {
      component: (await import('./bundle/license-bundle')).LicenseBundle,
      inputs: { rows: [...rows] },
    };
  }
  if (!tile) return null;
  const configurationView = configuration
    ? await loadConfigurationView(view, configuration, range)
    : null;
  if (configurationView) return configurationView;

  if (view === 'summary') {
    return {
      component: (await import('./summary/license-summary')).LicenseSummary,
      inputs: {
        row: tile.row,
        title: tile.title,
        scope,
        settings,
        ...(configuration ? { configuration } : {}),
      },
    };
  }
  const breakdownView = await loadBreakdownView(view, context, tile.row);
  if (breakdownView) return breakdownView;

  const inputs = {
    view,
    row: tile.row,
    range,
    settings,
    ...(configuration ? { configuration } : {}),
    ...(inheritRange ? { inheritRange } : {}),
  };
  const scopedInputs = { ...inputs, scope };
  if (scope === 'organization' || view === 'utilization' || view === 'heatmap') {
    return {
      component: (await import('./detail/license-detail')).LicenseDetail,
      inputs: scope === 'organization' ? inputs : scopedInputs,
    };
  }

  return {
    component: (await import('./group-details/group-details')).GroupDetails,
    inputs: scopedInputs,
  };
};

async function loadConfigurationView(
  view: LicenseActionId,
  configuration: string,
  range: DrilldownRange,
): Promise<LicenseDrilldownView | null> {
  if (view === 'compare') {
    return {
      component: (await import('./configuration/configuration-comparison')).ConfigurationComparison,
      inputs: { configuration, range },
    };
  }
  if (view === 'user' || view === 'percentile') {
    return {
      component: (await import('./configuration/configuration-grid')).ConfigurationGrid,
      inputs: { configuration, range, view },
    };
  }
  return null;
}

async function loadBreakdownView(
  view: LicenseActionId,
  context: LicenseDrilldownContext,
  parentRow: OrganizationRow,
): Promise<LicenseDrilldownView | null> {
  if (!hasKey(BREAKDOWN_REPORTS, view)) return null;
  const { scope, reportRange, inheritRange } = context;
  const parentDivision = scope === 'division' && view === 'department' && inheritRange;
  if (scope !== 'organization' && !parentDivision) return null;

  const breakdown = BREAKDOWN_REPORTS[view];
  return {
    component: await breakdown.load(),
    inputs: {
      parentRow,
      initialRange: reportRange ?? { kind: 'days', days: '30' },
      menu: { mainMenuName: 'License', subMenuName: breakdown.label },
      ...(parentDivision ? { parentDivision: true } : {}),
    },
  };
}

export const LICENSE_DRILLDOWN_LOADER = new InjectionToken<LicenseDrilldownLoader>(
  'License drilldown loader',
  { providedIn: 'root', factory: () => loadLicenseDrilldown },
);
