import { EnvironmentProviders } from '@angular/core';
import { provideHighcharts } from 'highcharts-angular';

export function provideHighchartsCharts(): EnvironmentProviders {
  return provideHighcharts({
    instance: () => import('highcharts/esm/highcharts').then((module) => module.default),
    modules: () => [
      import('highcharts/esm/highcharts-more'),
      import('highcharts/esm/modules/heatmap'),
      import('highcharts/esm/modules/accessibility'),
      import('highcharts/esm/modules/exporting').then(
        () => import('highcharts/esm/modules/export-data'),
      ),
    ],
    options: {
      chart: { backgroundColor: '#ffffff', plotBackgroundColor: '#ffffff' },
      credits: { enabled: false },
      exporting: { enabled: false },
    },
  });
}
