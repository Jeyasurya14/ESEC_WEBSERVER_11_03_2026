/**
 * Adding a new license drilldown report:
 * 1. Write a `*.drilldown-descriptor.ts` file exporting a `DrilldownDescriptor`
 *    (see `drilldown-descriptor.ts` for the interface).
 * 2. Import it here and add it to `ALL_DRILLDOWN_DESCRIPTORS` below.
 * 3. Add an entry to `LABELS` in `license-actions.ts`, and list the action id in the
 *    right `LICENSE_ACTIONS[scope]` array (and/or `CONFIGURATION_ACTIONS`).
 *
 * `license-actions.ts` remains the permanent source of truth for which actions appear
 * on the action bar and what their button text reads - this descriptor registry only
 * decides how a given action id resolves to a view once it has been clicked. That split
 * is a deliberate, permanent design decision, not something a later task will change.
 */
import { DrilldownDescriptor } from './drilldown-descriptor';
import { bundleDrilldown } from './bundle/bundle.drilldown-descriptor';
import { configurationDrilldown } from './configuration/configuration.drilldown-descriptor';
import { detailDrilldown } from './detail/detail.drilldown-descriptor';
import { divisionDrilldown } from '../division/division.drilldown-descriptor';
import { departmentDrilldown } from '../department/department.drilldown-descriptor';
import { reservationDrilldown } from '../group/group.drilldown-descriptor';

export const ALL_DRILLDOWN_DESCRIPTORS: readonly DrilldownDescriptor[] = [
  bundleDrilldown,
  configurationDrilldown,
  divisionDrilldown,
  departmentDrilldown,
  reservationDrilldown,
  detailDrilldown,
];
