import type { DrilldownDescriptor } from '../bottom-reports/drilldown-descriptor';

export const departmentDrilldown: DrilldownDescriptor = {
  ids: ['department'],
  label: 'Department',
  scopes: ['organization', 'division'],
  // detail.drilldown-descriptor.ts's carve-out for the 'department' id must stay the exact
  // logical complement of this predicate; drilldown-registry.spec.ts's "has at most one
  // descriptor matching any (scope, configuration, inheritRange, id)" test guards that.
  matches: ({ tile, scope, inheritRange }) =>
    !!tile && (scope === 'organization' || inheritRange === true),
  load: async ({ tile, reportRange, scope }) => ({
    component: (await import('./department')).Department,
    inputs: {
      parentRow: tile!.row,
      initialRange: reportRange ?? { kind: 'days', days: '30' },
      menu: { mainMenuName: 'License', subMenuName: 'Department' },
      ...(scope !== 'organization' ? { parentDivision: true } : {}),
    },
  }),
};
