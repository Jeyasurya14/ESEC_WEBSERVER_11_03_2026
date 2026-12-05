import { describe, expect, it } from 'vitest';
import { reportSettings } from '../../../../testing/report-fixtures';
import {
  DrilldownDescriptor,
  LicenseDrilldownContext,
  LicenseDrilldownView,
  resolveDrilldown,
} from './drilldown-descriptor';

const settings = reportSettings();
const baseContext: LicenseDrilldownContext = {
  scope: 'organization',
  tile: null,
  rows: [],
  range: { startDate: new Date(2026, 10, 1), endDate: new Date(2026, 10, 15), workingDaysOnly: true },
  settings,
};
const view: LicenseDrilldownView = { component: class {}, inputs: {} };

describe('resolveDrilldown', () => {
  it('returns null when no descriptor matches', async () => {
    expect(await resolveDrilldown([], 'summary', baseContext)).toBeNull();
  });

  it('resolves through the one descriptor whose matches() accepts the context', async () => {
    const descriptor: DrilldownDescriptor = {
      ids: ['summary'],
      label: 'Summary',
      scopes: ['organization'],
      matches: (ctx) => ctx.id === 'summary',
      load: async () => view,
    };
    expect(await resolveDrilldown([descriptor], 'summary', baseContext)).toBe(view);
  });

  it('throws when two descriptors both match', async () => {
    const descriptor: DrilldownDescriptor = {
      ids: ['summary'],
      label: 'Summary',
      scopes: ['organization'],
      matches: () => true,
      load: async () => view,
    };
    await expect(resolveDrilldown([descriptor, descriptor], 'summary', baseContext)).rejects.toThrow(
      'More than one drilldown descriptor matched "summary"',
    );
  });
});
