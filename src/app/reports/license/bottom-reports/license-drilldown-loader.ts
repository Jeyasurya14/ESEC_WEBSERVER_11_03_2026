import { InjectionToken } from '@angular/core';
import { CONFIGURATION_ACTIONS, LICENSE_ACTIONS, LicenseActionId } from './license-actions';
import { ALL_DRILLDOWN_DESCRIPTORS } from './drilldown-registry';
import { resolveDrilldown } from './drilldown-descriptor';
import type { LicenseDrilldownContext, LicenseDrilldownView } from './drilldown-descriptor';

export type { LicenseDrilldownContext, LicenseDrilldownView };

export type LicenseDrilldownLoader = (
  action: LicenseActionId,
  context: LicenseDrilldownContext,
) => Promise<LicenseDrilldownView | null>;

export const loadLicenseDrilldown: LicenseDrilldownLoader = async (action, context) => {
  const resolved = resolveDrilldown(ALL_DRILLDOWN_DESCRIPTORS, action, context);
  if (resolved) return resolved;

  const { scope, tile, range, settings, configuration, inheritRange } = context;
  const supported = configuration ? CONFIGURATION_ACTIONS : LICENSE_ACTIONS[scope];
  const view = supported.find((id) => id === action);
  if (!view) return null;

  // Bundle and configuration-mode views are owned by their descriptors; reaching here for
  // `compare`/`user`/`percentile` means configuration mode is not active.
  if (view === 'bundle') return null;
  if (!tile) return null;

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

export const LICENSE_DRILLDOWN_LOADER = new InjectionToken<LicenseDrilldownLoader>(
  'License drilldown loader',
  { providedIn: 'root', factory: () => loadLicenseDrilldown },
);
