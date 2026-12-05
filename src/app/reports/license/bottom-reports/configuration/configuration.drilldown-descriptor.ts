import type { DrilldownDescriptor } from '../drilldown-descriptor';

export const configurationDrilldown: DrilldownDescriptor = {
  ids: ['compare', 'user', 'percentile'],
  label: 'Configuration',
  scopes: ['configuration'],
  matches: ({ tile }) => !!tile,
  load: async ({ id, configuration, range }) => {
    if (id === 'compare') {
      return {
        component: (await import('./configuration-comparison')).ConfigurationComparison,
        inputs: { configuration, range },
      };
    }
    return {
      component: (await import('./configuration-grid')).ConfigurationGrid,
      inputs: { configuration, range, view: id },
    };
  },
};
