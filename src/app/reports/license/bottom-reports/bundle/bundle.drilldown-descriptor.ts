import type { DrilldownDescriptor } from '../drilldown-descriptor';

export const bundleDrilldown: DrilldownDescriptor = {
  ids: ['bundle'],
  label: 'Bundle',
  scopes: ['organization'],
  matches: ({ rows }) => rows.length > 0,
  load: async ({ rows }) => ({
    component: (await import('./license-bundle')).LicenseBundle,
    inputs: { rows: [...rows] },
  }),
};
