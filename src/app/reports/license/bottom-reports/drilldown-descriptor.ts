import { Type } from '@angular/core';
import { ReportRange } from '../../../shared/filters/range-filter';
import { ReportSettings } from '../../../shared/report-state/report-settings.service';
import { LicenseScope } from '../shared/grouped-reports';
import { OrganizationRow, OrganizationTile } from '../organization/organization.data';
import { DrilldownRange } from './drilldown-range';
import type { LicenseActionId } from './license-actions';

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

export interface DrilldownDescriptor {
  ids: readonly LicenseActionId[];
  label: string;
  scopes: readonly (LicenseScope | 'configuration')[];
  matches(context: LicenseDrilldownContext & { id: LicenseActionId }): boolean;
  load(context: LicenseDrilldownContext & { id: LicenseActionId }): Promise<LicenseDrilldownView>;
}

export function actionsForScope(
  descriptors: readonly DrilldownDescriptor[],
  scope: LicenseScope,
  configuration: boolean,
): readonly LicenseActionId[] {
  const effectiveScope = configuration ? 'configuration' : scope;
  return descriptors
    .filter((descriptor) => descriptor.scopes.includes(effectiveScope))
    .flatMap((descriptor) => descriptor.ids);
}

export function resolveDrilldown(
  descriptors: readonly DrilldownDescriptor[],
  id: LicenseActionId,
  context: LicenseDrilldownContext,
): Promise<LicenseDrilldownView> | null {
  const contextWithId = { ...context, id };
  const effectiveScope = context.configuration ? 'configuration' : context.scope;
  const matching = descriptors.filter(
    (descriptor) =>
      descriptor.ids.includes(id) &&
      descriptor.scopes.includes(effectiveScope) &&
      descriptor.matches(contextWithId),
  );
  if (matching.length === 0) return null;
  if (matching.length > 1) {
    return Promise.reject(new Error(`More than one drilldown descriptor matched "${id}"`));
  }
  return matching[0].load(contextWithId);
}
