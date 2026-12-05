import type { DrilldownDescriptor } from '../bottom-reports/drilldown-descriptor';

export const departmentDrilldown: DrilldownDescriptor = {
  ids: ['department'],
  label: 'Department',
  scopes: ['organization', 'division'],
  matches: ({ scope, inheritRange }) => scope === 'organization' || inheritRange === true,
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
