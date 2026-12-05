import type { DrilldownDescriptor } from '../bottom-reports/drilldown-descriptor';

export const reservationDrilldown: DrilldownDescriptor = {
  ids: ['reservation'],
  label: 'Reservation',
  scopes: ['organization'],
  matches: ({ tile }) => !!tile,
  load: async ({ tile, reportRange }) => ({
    component: (await import('./group')).Group,
    inputs: {
      parentRow: tile!.row,
      initialRange: reportRange ?? { kind: 'days', days: '30' },
      menu: { mainMenuName: 'License', subMenuName: 'Group' },
    },
  }),
};
