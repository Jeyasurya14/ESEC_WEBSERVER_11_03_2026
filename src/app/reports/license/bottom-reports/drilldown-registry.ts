import { DrilldownDescriptor } from './drilldown-descriptor';
import { bundleDrilldown } from './bundle/bundle.drilldown-descriptor';
import { configurationDrilldown } from './configuration/configuration.drilldown-descriptor';

export const ALL_DRILLDOWN_DESCRIPTORS: readonly DrilldownDescriptor[] = [
  bundleDrilldown,
  configurationDrilldown,
];
