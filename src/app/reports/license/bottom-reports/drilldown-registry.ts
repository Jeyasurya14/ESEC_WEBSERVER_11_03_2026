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
