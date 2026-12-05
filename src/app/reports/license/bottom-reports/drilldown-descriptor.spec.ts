import { describe, expect, it } from 'vitest';
import { reportSettings } from '../../../../testing/report-fixtures';
import { DrilldownDescriptor, actionsForScope, resolveDrilldown } from './drilldown-descriptor';
import { LicenseDrilldownContext, LicenseDrilldownView } from './license-drilldown-loader';

const settings = reportSettings();
const baseContext: LicenseDrilldownContext = {
  scope: 'organization',
  tile: null,
  rows: [],
  range: { startDate: new Date(2026, 10, 1), endDate: new Date(2026, 10, 15), workingDaysOnly: true },
  settings,
};
const view: LicenseDrilldownView = { component: class {} as never, inputs: {} };

describe('actionsForScope', () => {
  it('flattens matching descriptors in order, by scope', () => {
    const descriptors: DrilldownDescriptor[] = [
      {
        ids: ['summary'],
        label: 'Summary',
        scopes: ['organization', 'division'],
        matches: () => true,
        load: async () => view,
      },
      {
        ids: ['bundle'],
        label: 'Bundle',
        scopes: ['organization'],
        matches: () => true,
        load: async () => view,
      },
    ];
    expect(actionsForScope(descriptors, 'organization', false)).toEqual(['summary', 'bundle']);
    expect(actionsForScope(descriptors, 'division', false)).toEqual(['summary']);
  });

  it('uses the configuration pseudo-scope instead of the real scope when configuration mode is on', () => {
    const descriptors: DrilldownDescriptor[] = [
      {
        ids: ['compare'],
        label: 'Compare',
        scopes: ['configuration'],
        matches: () => true,
        load: async () => view,
      },
      {
        ids: ['summary'],
        label: 'Summary',
        scopes: ['organization'],
        matches: () => true,
        load: async () => view,
      },
    ];
    expect(actionsForScope(descriptors, 'organization', true)).toEqual(['compare']);
  });
});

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
