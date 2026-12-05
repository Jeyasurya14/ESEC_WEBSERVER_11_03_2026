import type { DrilldownDescriptor } from '../bottom-reports/drilldown-descriptor';

export const divisionDrilldown: DrilldownDescriptor = {
  ids: ['division'],
  label: 'Division',
  scopes: ['organization'],
  matches: ({ tile }) => !!tile,
  load: async ({ tile, reportRange }) => ({
    component: (await import('./division')).Division,
    inputs: {
      parentRow: tile!.row,
      initialRange: reportRange ?? { kind: 'days', days: '30' },
      menu: { mainMenuName: 'License', subMenuName: 'Division' },
    },
  }),
};
