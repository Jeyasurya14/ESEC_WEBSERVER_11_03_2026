import { InjectionToken } from '@angular/core';
import { LicenseActionId } from './license-actions';
import { ALL_DRILLDOWN_DESCRIPTORS } from './drilldown-registry';
import { resolveDrilldown } from './drilldown-descriptor';
import type { LicenseDrilldownContext, LicenseDrilldownView } from './drilldown-descriptor';

export type { LicenseDrilldownContext, LicenseDrilldownView };

export type LicenseDrilldownLoader = (
  action: LicenseActionId,
  context: LicenseDrilldownContext,
) => Promise<LicenseDrilldownView | null>;

export const loadLicenseDrilldown: LicenseDrilldownLoader = (action, context) =>
  resolveDrilldown(ALL_DRILLDOWN_DESCRIPTORS, action, context) ?? Promise.resolve(null);

export const LICENSE_DRILLDOWN_LOADER = new InjectionToken<LicenseDrilldownLoader>(
  'License drilldown loader',
  { providedIn: 'root', factory: () => loadLicenseDrilldown },
);
