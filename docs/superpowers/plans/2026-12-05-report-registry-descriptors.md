# Self-Registering Report Descriptors Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the two hand-maintained report dispatch tables (the top-level `reports/report-registry.ts` menu→component map, and the three-file license drilldown dispatch in `reports/license/bottom-reports/`) with self-registering descriptors, so a new report is added by creating a folder + one descriptor file + one barrel import line, with zero behavior change to any existing report.

**Architecture:** Each report folder gains a small descriptor file describing its own eligibility (`menus` for top-level reports; `ids` + `scopes` + `matches(context)` for drilldown reports) and its own lazy `load()`. A barrel file per registry imports every descriptor and exposes the same public functions the rest of the app already calls (`loadReport`/`hasReport`, `licenseActions`/`LICENSE_ACTIONS`/`loadLicenseDrilldown`), computed from the descriptor list instead of a hand-written table. Migration is strangler-fig: the barrel falls back to the existing legacy table for anything not yet migrated, so the app works after every single commit.

**Tech Stack:** Angular 21 standalone components, TypeScript, Vitest.

**Spec:** [docs/superpowers/specs/2026-12-05-report-registry-descriptors-design.md](../specs/2026-12-05-report-registry-descriptors-design.md)

## Global Constraints

- No behavior change: every existing menu click / drilldown click must open exactly the component + inputs it opens today (spec, Goals).
- Lazy-loading (`() => import(...)`) must be preserved for every report (spec, Constraints).
- It must be impossible for two descriptors to silently claim the same menu key or the same scope+action without a thrown error at resolution time (spec, Constraints / Resolved #3).
- Existing spec files must keep passing or be updated to assert the same outcome through the new mechanism — never deleted to make migration easier (spec, Constraints). In particular `loadLicenseDrilldown`, `licenseActions`, and `LICENSE_ACTIONS` keep their current exported names and signatures (confirmed call sites: `license-drilldown-components.spec.ts`, `license-actions.spec.ts`, `license-drilldown.ts`).
- Migration is incremental: legacy tables stay in place and act as fallback until every entry they cover has a descriptor (spec, Migration strategy).
- `DrilldownDescriptor.ids` is `readonly LicenseActionId[]` (not a single id) — several ids can share one folder/component (spec, Resolved #1).
- `DrilldownDescriptor.scopes` is `readonly (LicenseScope | 'configuration')[]` — configuration mode is a pseudo-scope, not a side flag (spec, Resolved #2).
- Breakdown folders (`division`/`department`/`group`) get two descriptor files in the same folder — one top-level, one drilldown (spec, Resolved #4).

## Review Focus

- Two descriptors both matching the same `(id, context)` during the overlap window must throw at resolution, never silently pick one by array order.
- An action the bar shows (because some descriptor's `scopes` lists the current scope) that no descriptor's `matches()` actually accepts for that id resolves to `null` today (silent no-op) and must keep doing exactly that — not start throwing, and not start opening the wrong component. This is why Tasks 5–8 reuse the existing exhaustive `it.each` pinning tables rather than writing new ones: those tables already exercise every id this migration touches for the scopes the UI can actually reach.
- A `configuration`-mode click must never resolve through a descriptor that only lists real scopes (e.g. `'organization'`) in `scopes` — pseudo-scope and real scopes must stay disjoint in matching.
- The breakdown folders' two descriptors (top-level menu open vs. organization-breakdown drilldown open) must resolve independently without the two registries colliding on the same key.
- Before either legacy table is deleted, every key it covers must already be reachable through a descriptor — verified by a test that fails loudly if a key is dropped, not just by manual review.

---

## File Structure

New files:
- `src/app/reports/report-descriptor.ts` — shared `ReportDescriptor` type + `buildReportRegistry()` helper (top-level).
- `src/app/reports/license/bottom-reports/drilldown-descriptor.ts` — shared `DrilldownDescriptor` type + `buildDrilldownRegistry()` helper.
- One `*.descriptor.ts` per top-level report folder (added across Tasks 2 and 3).
- One `*.drilldown-descriptor.ts` per drilldown family (Tasks 5–8).

Modified files:
- `src/app/reports/report-registry.ts` — becomes a thin façade over the descriptor registry + legacy fallback, then (Task 3) the façade becomes the only source.
- `src/app/reports/license/bottom-reports/license-actions.ts` and `license-drilldown-loader.ts` — become thin façades, then (Task 9) are reduced to re-exports of the registry's computed values, with their internal tables deleted.
- `src/app/reports/license/bottom-reports/license-drilldown.ts` — swaps its two imports for the façade exports (no behavior change expected; façade keeps the same names).

---

### Task 1: Top-level descriptor type + registry helper (no reports migrated yet)

**Files:**
- Create: `src/app/reports/report-descriptor.ts`
- Test: `src/app/reports/report-descriptor.spec.ts`
- Modify: `src/app/reports/report-registry.ts` (consume the helper, keep `REPORT_ENTRIES` as the fallback source; no behavior change)

**Interfaces:**
- Produces:
  ```ts
  export interface ReportDescriptor {
    menus: ReadonlyArray<{ mainMenuName: string; subMenuName: string }>;
    load: () => Promise<Type<unknown>>;
  }
  export function buildReportRegistry(
    descriptors: readonly ReportDescriptor[],
    legacyEntries: ReadonlyArray<[string, () => Promise<Type<unknown>>]>,
  ): Map<string, () => Promise<Type<unknown>>>;
  ```
  `buildReportRegistry` returns a `Map` keyed by `` `${mainMenuName}/${subMenuName}` ``: one entry per descriptor menu, then one entry per legacy pair whose key isn't already claimed by a descriptor. Throws (reusing the existing `assertNoDuplicateReportKeys` message format) if two descriptors claim the same key.
- Consumes: nothing (first task).

- [ ] **Step 1: Write the failing tests**

```ts
describe('buildReportRegistry', () => {
  it('maps every menu a descriptor declares to its loader', async () => {
    const load = async () => FakeComponent;
    const map = buildReportRegistry(
      [{ menus: [{ mainMenuName: 'A', subMenuName: 'One' }, { mainMenuName: 'A', subMenuName: 'Two' }], load }],
      [],
    );
    expect(await map.get('A/One')?.()).toBe(FakeComponent);
    expect(await map.get('A/Two')?.()).toBe(FakeComponent);
  });

  it('falls back to a legacy entry when no descriptor claims its key', async () => {
    const legacyLoad = async () => FakeComponent;
    const map = buildReportRegistry([], [['A/One', legacyLoad]]);
    expect(await map.get('A/One')?.()).toBe(FakeComponent);
  });

  it('prefers a descriptor over a legacy entry with the same key', async () => {
    const descriptorLoad = async () => FakeComponent;
    const map = buildReportRegistry(
      [{ menus: [{ mainMenuName: 'A', subMenuName: 'One' }], load: descriptorLoad }],
      [['A/One', async () => OtherComponent]],
    );
    expect(await map.get('A/One')?.()).toBe(FakeComponent);
  });

  it('throws when two descriptors claim the same menu key', () => {
    const load = async () => FakeComponent;
    expect(() =>
      buildReportRegistry(
        [
          { menus: [{ mainMenuName: 'A', subMenuName: 'One' }], load },
          { menus: [{ mainMenuName: 'A', subMenuName: 'One' }], load },
        ],
        [],
      ),
    ).toThrow('registers the same report key twice');
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/app/reports/report-descriptor.spec.ts`
Expected: FAIL with "buildReportRegistry is not defined" (or module not found).

- [ ] **Step 3: Implement `buildReportRegistry` in `src/app/reports/report-descriptor.ts`**

Build the Map by first inserting one entry per descriptor menu (throwing via the existing duplicate-key error text if a key repeats across descriptors), then inserting each legacy pair only if `!map.has(key)`.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/app/reports/report-descriptor.spec.ts`
Expected: PASS

- [ ] **Step 5: Wire `report-registry.ts` to use it with zero descriptors**

Modify `report-registry.ts`: replace `export const REPORT_LOADERS = new Map(REPORT_ENTRIES)` with
`export const REPORT_LOADERS = buildReportRegistry([], REPORT_ENTRIES)`. Keep `assertNoDuplicateReportKeys(REPORT_ENTRIES)` call as-is for now (it still protects the legacy array; Task 3 removes it once the array is empty). `hasReport`/`loadReport` are unchanged.

- [ ] **Step 6: Run the existing report-registry suite to confirm no behavior change**

Run: `npx vitest run src/app/reports/report-registry.spec.ts`
Expected: PASS, unchanged.

- [ ] **Step 7: Commit**

```bash
git add src/app/reports/report-descriptor.ts src/app/reports/report-descriptor.spec.ts src/app/reports/report-registry.ts
git commit -m "feat(reports): add descriptor-based report registry helper"
```

---

### Task 2: Migrate the top-level pilot report (`LICENSE/User`)

**Files:**
- Create: `src/app/reports/license/user/user.descriptor.ts`
- Modify: `src/app/reports/report-registry.ts` (pass the new descriptor in, remove the `LICENSE/User` entry from `REPORT_ENTRIES`)
- Test: `src/app/reports/report-registry.spec.ts` (existing suite; no new test needed — it already asserts `loadReport({ mainMenuName: 'LICENSE', subMenuName: 'Organization' })`, add one line for User to pin the migrated path)

**Interfaces:**
- Consumes: `ReportDescriptor` from Task 1.
- Produces: `userReport: ReportDescriptor` (used by the barrel built in Task 3).

- [ ] **Step 1: Write the pinning test**

In `report-registry.spec.ts`, add:
```ts
it('opens User through its own descriptor', async () => {
  const component = await loadReport({ mainMenuName: 'LICENSE', subMenuName: 'User' });
  expect(component).toBe(User);
});
```
(Import `User` from `./license/user/user` at the top of the file.)

- [ ] **Step 2: Run it to verify it currently passes via the legacy path**

Run: `npx vitest run src/app/reports/report-registry.spec.ts -t "opens User"`
Expected: PASS (legacy `REPORT_ENTRIES` still serves it) — this confirms the test is correct before the migration, not a false positive after.

- [ ] **Step 3: Create `user.descriptor.ts`**

```ts
export const userReport: ReportDescriptor = {
  menus: [{ mainMenuName: 'LICENSE', subMenuName: 'User' }],
  load: () => import('./user').then((m) => m.User),
};
```

- [ ] **Step 4: Wire it into `report-registry.ts` and remove the legacy entry**

Change `buildReportRegistry([], REPORT_ENTRIES)` to `buildReportRegistry([userReport], REPORT_ENTRIES)`, and delete the `['LICENSE/User', ...]` tuple from `REPORT_ENTRIES`.

- [ ] **Step 5: Run the full report-registry suite**

Run: `npx vitest run src/app/reports/report-registry.spec.ts`
Expected: PASS, including the new test — now served by the descriptor, not the legacy array.

- [ ] **Step 6: Commit**

```bash
git add src/app/reports/license/user/user.descriptor.ts src/app/reports/report-registry.ts src/app/reports/report-registry.spec.ts
git commit -m "feat(reports): migrate LICENSE/User to a self-registering descriptor"
```

---

### Task 3: Migrate every remaining top-level entry; delete the legacy array

**Files:**
- Create: one `*.descriptor.ts` per remaining distinct loader, next to its component:
  `my-reports/my-license-report.descriptor.ts`, `dashboard/dashboard-license.descriptor.ts`, `dashboard/dashboard-agent.descriptor.ts`, `license/organization/organization.descriptor.ts`, `license/division/division.descriptor.ts`, `license/department/department.descriptor.ts`, `license/group/group.descriptor.ts`, `license/organization-week/organization-week.descriptor.ts`, `license/organization-comparison/organization-comparison.descriptor.ts`, `license/feature-groups/feature-groups.descriptor.ts`, `license/custom-report/custom-report.descriptor.ts`, `license/denial/denial.descriptor.ts`, `license/borrow/borrow.descriptor.ts`, `license/usage/usage.descriptor.ts`, `license/computer/computer.descriptor.ts`, `license/group-member/group-member.descriptor.ts`, `license/license-agent/license-agent.descriptor.ts`, `license/debug-data/debug-data.descriptor.ts`.
- Modify: `src/app/reports/report-registry.ts` — import all descriptors, delete `REPORT_ENTRIES`, delete `assertNoDuplicateReportKeys(REPORT_ENTRIES)` call site (the function itself stays, used by `buildReportRegistry` and its own test), call `buildReportRegistry(ALL_REPORT_DESCRIPTORS, [])`.

**Interfaces:**
- Consumes: `ReportDescriptor` (Task 1), the pattern from Task 2.
- Produces: `ALL_REPORT_DESCRIPTORS: readonly ReportDescriptor[]` in `report-registry.ts`, used by nothing outside this file (top-level registry has no further consumers).

- [ ] **Step 1: Write the exhaustiveness test first**

In `report-registry.spec.ts`, replace the `it.each([...REPORT_LOADERS.keys()])` test's key source with a literal snapshot of today's 19 menu keys (copy the `REPORT_ENTRIES` keys verbatim before deleting them: `MY REPORTS/Server`, `MY REPORTS/Feature`, `MY REPORTS/Division`, `MY REPORTS/Department`, `MY REPORTS/Group`, `DASHBOARD/Configuration`, `DASHBOARD/Division`, `DASHBOARD/Department`, `DASHBOARD/Agent (Linux)`, `DASHBOARD/Agent (Windows)`, `LICENSE/Organization`, `LICENSE/Division`, `LICENSE/Department`, `LICENSE/Group`, `LICENSE/Organization By Week`, `LICENSE/Organization By Year Month`, `LICENSE/My Feature`, `LICENSE/Report Type 1`, `LICENSE/Denial`, `LICENSE/Borrow`, `LICENSE/Usage`, `LICENSE/User`, `LICENSE/Computer`, `LICENSE/Group Member`, `LICENSE/License and Agent Combined`, `LICENSE/Debug Data`) as a new constant `EXPECTED_REPORT_KEYS` at the top of the spec, and assert `expect(new Set(REPORT_LOADERS.keys())).toEqual(new Set(EXPECTED_REPORT_KEYS))` in a new test. This is the Review Focus check: no key may be silently dropped when the legacy array disappears.

- [ ] **Step 2: Run it to verify it passes against today's legacy table**

Run: `npx vitest run src/app/reports/report-registry.spec.ts -t "every expected report key"`
Expected: PASS before any descriptor is added (sanity check that the literal list is correct).

- [ ] **Step 3: Create each `*.descriptor.ts` file**

Same shape as Task 2's `user.descriptor.ts`, one per bullet above, each with its `menus` array copied verbatim from the matching `REPORT_ENTRIES` tuple(s) it replaces (e.g. `my-license-report.descriptor.ts`'s `menus` has 5 entries: `MY REPORTS/Server|Feature|Division|Department|Group`; `dashboard-license.descriptor.ts` has 3: `DASHBOARD/Configuration|Division|Department`; `dashboard-agent.descriptor.ts` has 2: `DASHBOARD/Agent (Linux)|Agent (Windows)`; the rest have 1 each).

- [ ] **Step 4: Wire them into `report-registry.ts`, delete `REPORT_ENTRIES`**

Import all 18 descriptors (plus `userReport` from Task 2) into `ALL_REPORT_DESCRIPTORS`, call `buildReportRegistry(ALL_REPORT_DESCRIPTORS, [])`, delete `REPORT_ENTRIES` and its `assertNoDuplicateReportKeys` call.

- [ ] **Step 5: Run the full report-registry suite**

Run: `npx vitest run src/app/reports/report-registry.spec.ts`
Expected: PASS, including the exhaustiveness test and the `it.each` per-report render test (now sourced from `REPORT_LOADERS.keys()`, which is now fully descriptor-driven).

- [ ] **Step 6: Commit**

```bash
git add src/app/reports/ -- '*.descriptor.ts'
git add src/app/reports/report-registry.ts src/app/reports/report-registry.spec.ts
git commit -m "feat(reports): migrate all top-level reports to descriptors, retire legacy table"
```

---

### Task 4: Drilldown descriptor type + registry helper (no drilldowns migrated yet)

**Files:**
- Create: `src/app/reports/license/bottom-reports/drilldown-descriptor.ts`
- Test: `src/app/reports/license/bottom-reports/drilldown-descriptor.spec.ts`
- Modify: `src/app/reports/license/bottom-reports/license-actions.ts` and `license-drilldown-loader.ts` (consume the helper with zero descriptors; no behavior change)

**Interfaces:**
- Produces:
  ```ts
  export interface DrilldownDescriptor {
    ids: readonly LicenseActionId[];
    label: string;
    scopes: readonly (LicenseScope | 'configuration')[];
    matches(context: LicenseDrilldownContext & { id: LicenseActionId }): boolean;
    load(context: LicenseDrilldownContext & { id: LicenseActionId }): Promise<LicenseDrilldownView>;
  }
  export function actionsForScope(
    descriptors: readonly DrilldownDescriptor[],
    scope: LicenseScope,
    configuration: boolean,
  ): readonly LicenseActionId[];
  export function resolveDrilldown(
    descriptors: readonly DrilldownDescriptor[],
    id: LicenseActionId,
    context: LicenseDrilldownContext,
  ): Promise<LicenseDrilldownView> | null;
  ```
  `actionsForScope` filters descriptors on `scopes.includes(configuration ? 'configuration' : scope)` and flattens their `ids`, preserving descriptor order then within-descriptor `ids` order (matches today's `LICENSE_ACTIONS` ordering contract exercised by `license-actions.spec.ts`).
  `resolveDrilldown` finds descriptors whose `ids` contains `id` **and** whose `matches({ ...context, id })` is true; returns `null` if none match (today's "not supported here" case); throws `` `More than one drilldown descriptor matched "${id}"` `` if more than one does.
- Consumes: `LicenseActionId`, `LicenseScope`, `LicenseDrilldownContext`, `LicenseDrilldownView` (existing types, unchanged).

- [ ] **Step 1: Write the failing tests**

```ts
describe('actionsForScope', () => {
  it('flattens matching descriptors in order, by scope', () => {
    const descriptors: DrilldownDescriptor[] = [
      { ids: ['summary'], label: 'Summary', scopes: ['organization', 'division'], matches: () => true, load: async () => view },
      { ids: ['bundle'], label: 'Bundle', scopes: ['organization'], matches: () => true, load: async () => view },
    ];
    expect(actionsForScope(descriptors, 'organization', false)).toEqual(['summary', 'bundle']);
    expect(actionsForScope(descriptors, 'division', false)).toEqual(['summary']);
  });

  it('uses the configuration pseudo-scope instead of the real scope when configuration mode is on', () => {
    const descriptors: DrilldownDescriptor[] = [
      { ids: ['compare'], label: 'Compare', scopes: ['configuration'], matches: () => true, load: async () => view },
      { ids: ['summary'], label: 'Summary', scopes: ['organization'], matches: () => true, load: async () => view },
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
      ids: ['summary'], label: 'Summary', scopes: ['organization'],
      matches: (ctx) => ctx.id === 'summary', load: async () => view,
    };
    expect(await resolveDrilldown([descriptor], 'summary', baseContext)).toBe(view);
  });

  it('throws when two descriptors both match', async () => {
    const descriptor: DrilldownDescriptor = {
      ids: ['summary'], label: 'Summary', scopes: ['organization'],
      matches: () => true, load: async () => view,
    };
    await expect(resolveDrilldown([descriptor, descriptor], 'summary', baseContext)).rejects.toThrow(
      'More than one drilldown descriptor matched "summary"',
    );
  });
});
```
(`baseContext`/`view` are minimal fixtures matching `LicenseDrilldownContext`/`LicenseDrilldownView`, built the same way `license-drilldown-components.spec.ts` already builds its `tile`/`row`/`settings`/`range` fixtures.)

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/app/reports/license/bottom-reports/drilldown-descriptor.spec.ts`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `actionsForScope` and `resolveDrilldown` in `drilldown-descriptor.ts`**

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/app/reports/license/bottom-reports/drilldown-descriptor.spec.ts`
Expected: PASS

- [ ] **Step 5: Wire `license-actions.ts` and `license-drilldown-loader.ts` to the helper with zero descriptors**

In `license-actions.ts`: `licenseActions` keeps its existing signature/body for now (legacy `LICENSE_ACTIONS` table untouched) — just import `actionsForScope` and assert (via a throwaway `if` or a code comment, not a behavior change) that `actionsForScope([], scope, false)` returns `[]`, proving the wiring compiles. In `license-drilldown-loader.ts`: `loadLicenseDrilldown` tries `resolveDrilldown([], action, context)` first and falls back to the existing switch logic when it returns `null` — zero descriptors means it always falls back, so behavior is unchanged.

- [ ] **Step 6: Run the existing drilldown suites to confirm no behavior change**

Run: `npx vitest run src/app/reports/license/bottom-reports/license-actions.spec.ts src/app/reports/license/bottom-reports/license-drilldown-components.spec.ts src/app/reports/license/bottom-reports/license-drilldown.spec.ts`
Expected: PASS, unchanged.

- [ ] **Step 7: Commit**

```bash
git add src/app/reports/license/bottom-reports/drilldown-descriptor.ts src/app/reports/license/bottom-reports/drilldown-descriptor.spec.ts src/app/reports/license/bottom-reports/license-actions.ts src/app/reports/license/bottom-reports/license-drilldown-loader.ts
git commit -m "feat(license): add descriptor-based drilldown registry helper"
```

---

### Task 5: Migrate the `bundle` drilldown pilot

**Files:**
- Create: `src/app/reports/license/bottom-reports/bundle/bundle.drilldown-descriptor.ts`
- Modify: `license-drilldown-loader.ts` (pass the descriptor into `resolveDrilldown`, delete the `loadBundleView` branch), `license-actions.ts` (no change needed yet — `LICENSE_ACTIONS` keeps listing `'bundle'`; `actionsForScope` isn't wired to replace it until Task 9)

**Interfaces:**
- Consumes: `DrilldownDescriptor`, `resolveDrilldown` (Task 4).
- Produces: `bundleDrilldown: DrilldownDescriptor`.

- [ ] **Step 1: Write the pinning test**

Add to `license-drilldown-components.spec.ts` (it already has an `it.each` style for this file — add a standalone `it`):
```ts
it('opens bundle with the loaded rows', async () => {
  const view = await loadLicenseDrilldown('bundle', { scope: 'organization', tile: null, rows: [row], settings, range: anyRange });
  expect(view!.inputs['rows']).toEqual([row]);
});
```

- [ ] **Step 2: Run it to verify it passes via the legacy branch**

Run: `npx vitest run src/app/reports/license/bottom-reports/license-drilldown-components.spec.ts -t "opens bundle"`
Expected: PASS (legacy `loadBundleView` still handles it).

- [ ] **Step 3: Create `bundle.drilldown-descriptor.ts`**

```ts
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
```
Note: today's "disabled when 0 rows" behavior lives in `licenseActions()`'s `disabled` flag, not in the loader (an empty-rows bundle click never reaches the loader via the UI) — `matches` returning `false` on empty rows preserves `loadBundleView`'s existing `if (!rows.length) return null` guard for direct calls to `loadLicenseDrilldown`.

- [ ] **Step 4: Wire it in and delete the legacy branch**

In `license-drilldown-loader.ts`: call `resolveDrilldown([bundleDrilldown], action, context)` first; if it returns non-null, use it; otherwise fall through to the remaining legacy switch (which no longer has a `'bundle'` case — delete `loadBundleView` and its call site).

- [ ] **Step 5: Run the full drilldown suites**

Run: `npx vitest run src/app/reports/license/bottom-reports/license-drilldown-components.spec.ts src/app/reports/license/bottom-reports/license-drilldown.spec.ts`
Expected: PASS, including the new pinning test and the existing `it('reloads scoped reports...')`-style tests, now routed through the descriptor for `bundle`.

- [ ] **Step 6: Commit**

```bash
git add src/app/reports/license/bottom-reports/bundle/bundle.drilldown-descriptor.ts src/app/reports/license/bottom-reports/license-drilldown-loader.ts src/app/reports/license/bottom-reports/license-drilldown-components.spec.ts
git commit -m "feat(license): migrate bundle drilldown to a self-registering descriptor"
```

---

### Task 6: Migrate the `configuration` family (`compare`, `user`, `percentile`)

**Files:**
- Create: `src/app/reports/license/bottom-reports/configuration/configuration.drilldown-descriptor.ts`
- Modify: `license-drilldown-loader.ts` (delete `loadConfigurationView` and its call site once the descriptor covers it)

**Interfaces:**
- Consumes: `DrilldownDescriptor` (Task 4).
- Produces: `configurationDrilldown: DrilldownDescriptor`.

- [ ] **Step 1: Write the pinning tests** (one per id, mirroring the existing `reports: [LicenseActionId, string][]` table style in `license-drilldown-components.spec.ts`, but calling with `configuration: 'My Config'` set in the context)

```ts
it.each([
  ['compare', 'ConfigurationComparison'],
  ['user', 'ConfigurationGrid'],
  ['percentile', 'ConfigurationGrid'],
] as const)('opens %s in configuration mode', async (action, componentName) => {
  const view = await loadLicenseDrilldown(action, {
    scope: 'organization', tile, rows: [row], settings, range: anyRange, configuration: 'My Config',
  });
  expect(view!.component.name).toBe(componentName);
});
```

- [ ] **Step 2: Run them to verify they pass via the legacy branch**

Run: `npx vitest run src/app/reports/license/bottom-reports/license-drilldown-components.spec.ts -t "configuration mode"`
Expected: PASS.

- [ ] **Step 3: Create `configuration.drilldown-descriptor.ts`**

One descriptor with `ids: ['compare', 'user', 'percentile']`, `scopes: ['configuration']`, `matches: ({ id }) => true` (scope filtering already restricts this to configuration mode), `load` dispatching on `id` exactly as `loadConfigurationView` does today (`compare` → `configuration-comparison`'s `ConfigurationComparison`; `user`/`percentile` → `configuration-grid`'s `ConfigurationGrid` with `{ configuration, range, view: id }`).

- [ ] **Step 4: Wire it in and delete `loadConfigurationView`**

Pass `configurationDrilldown` alongside `bundleDrilldown` into the `resolveDrilldown([...], action, context)` list in `license-drilldown-loader.ts`; delete `loadConfigurationView` and its call site.

- [ ] **Step 5: Run the full drilldown suites**

Run: `npx vitest run src/app/reports/license/bottom-reports/license-drilldown-components.spec.ts src/app/reports/license/bottom-reports/license-drilldown.spec.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/app/reports/license/bottom-reports/configuration/configuration.drilldown-descriptor.ts src/app/reports/license/bottom-reports/license-drilldown-loader.ts
git commit -m "feat(license): migrate configuration drilldowns to a self-registering descriptor"
```

---

### Task 7: Migrate the breakdown family (`division`, `department`, `reservation`)

**Files:**
- Create: `src/app/reports/license/division/division.drilldown-descriptor.ts`, `src/app/reports/license/department/department.drilldown-descriptor.ts`, `src/app/reports/license/group/group.drilldown-descriptor.ts`
- Modify: `license-drilldown-loader.ts` (delete `loadBreakdownView`, `BREAKDOWN_REPORTS`, and their call site)

**Interfaces:**
- Consumes: `DrilldownDescriptor` (Task 4). Each breakdown folder already has a top-level `*.descriptor.ts` from Task 3 — this adds a second, differently-named file (`*.drilldown-descriptor.ts`) to the same folder, per spec Resolved #4.
- Produces: `divisionDrilldown`, `departmentDrilldown`, `reservationDrilldown: DrilldownDescriptor`.

- [ ] **Step 1: Write the pinning tests**

The existing `it.each(literal(['division', 'department', 'reservation']))('preserves the parent calendar period when opening %s', ...)` test in `license-drilldown-components.spec.ts` already pins this family's behavior end to end (parent row, `inheritRange`, SQL call shape). No new test is needed; this task's job is to make that existing test keep passing after the legacy code it exercises is deleted — treat it as the pinning test for this task.

- [ ] **Step 2: Run it to verify it currently passes via the legacy branch**

Run: `npx vitest run src/app/reports/license/bottom-reports/license-drilldown-components.spec.ts -t "preserves the parent calendar period"`
Expected: PASS.

- [ ] **Step 3: Create the three descriptor files**

`division.drilldown-descriptor.ts`:
```ts
export const divisionDrilldown: DrilldownDescriptor = {
  ids: ['division'],
  label: 'Division',
  scopes: ['organization'],
  matches: () => true,
  load: async ({ reportRange }) => ({
    component: (await import('./division')).Division,
    inputs: {
      parentRow /* from context.tile.row */,
      initialRange: reportRange ?? { kind: 'days', days: '30' },
      menu: { mainMenuName: 'License', subMenuName: 'Division' },
    },
  }),
};
```
`department.drilldown-descriptor.ts` is the same shape for `Department`, plus the `parentDivision` rule: `matches: ({ scope, inheritRange }) => scope === 'organization' || (scope === 'division' && inheritRange === true)`, and `load` adds `parentDivision: true` to inputs when `scope !== 'organization'`.
`group.drilldown-descriptor.ts` is the same shape for `Group`, id `'reservation'`, label `'Reservation'`.
(These three mirror `loadBreakdownView`'s existing branching exactly — copy its conditions, not new ones.)

- [ ] **Step 4: Wire them in and delete the legacy breakdown code**

Add all three to the `resolveDrilldown([...], ...)` list in `license-drilldown-loader.ts`; delete `loadBreakdownView`, `BREAKDOWN_REPORTS`, and their call site.

- [ ] **Step 5: Run the full drilldown suites**

Run: `npx vitest run src/app/reports/license/bottom-reports/license-drilldown-components.spec.ts src/app/reports/license/bottom-reports/license-drilldown.spec.ts src/app/reports/report-registry.spec.ts`
Expected: PASS — including `report-registry.spec.ts`, confirming the two registries (top-level menu descriptor vs. drilldown descriptor, both now present for Division/Department/Group) don't collide.

- [ ] **Step 6: Commit**

```bash
git add src/app/reports/license/division/division.drilldown-descriptor.ts src/app/reports/license/department/department.drilldown-descriptor.ts src/app/reports/license/group/group.drilldown-descriptor.ts src/app/reports/license/bottom-reports/license-drilldown-loader.ts
git commit -m "feat(license): migrate breakdown drilldowns to self-registering descriptors"
```

---

### Task 8: Migrate the detail/group-details family (remaining 16 ids)

**Files:**
- Create: `src/app/reports/license/bottom-reports/detail/detail.drilldown-descriptor.ts`
- Modify: `license-drilldown-loader.ts` (delete `loadDetailOrGroupView` and its call site, and the now-empty `loadLicenseDrilldown` wrapper collapses to just `resolveDrilldown(ALL_DRILLDOWN_DESCRIPTORS, action, context)`)

**Interfaces:**
- Consumes: `DrilldownDescriptor` (Task 4); `DETAIL_REPORTS`/`DetailView` (existing, from `detail/detail-reports.ts`, unchanged); `GroupReportView` (existing, from `group-details/group-queries.ts`, unchanged).
- Produces: `detailDrilldown: DrilldownDescriptor` covering `ids: ['summary', 'utilization', 'history', 'qos', 'heatmap', 'month', 'date', 'hours', 'usage', 'utilizationHours', 'checkoutUser', 'checkoutCount', 'longDuration', 'denial', 'borrow', 'assetInfo', 'debugData']`.

- [ ] **Step 1: Confirm the pinning test already exists**

`license-drilldown-components.spec.ts`'s `it.each(reports)` table (19 entries, including `summary` implicitly via other tests) already exercises every one of these ids end to end today. This task's job is to keep that table green after deleting the legacy code — no new test file needed, per the file structure above.

- [ ] **Step 2: Run it to verify it currently passes via the legacy branch**

Run: `npx vitest run src/app/reports/license/bottom-reports/license-drilldown-components.spec.ts`
Expected: PASS (full file, baseline before this task's change).

- [ ] **Step 3: Create `detail.drilldown-descriptor.ts`**

One descriptor whose `matches` and `load` reproduce `loadSummaryView` + `loadDetailOrGroupView` exactly:
```ts
export const detailDrilldown: DrilldownDescriptor = {
  ids: ['summary', 'utilization', 'history', 'qos', 'heatmap', 'month', 'date', 'hours', 'usage',
        'utilizationHours', 'checkoutUser', 'checkoutCount', 'longDuration', 'denial', 'borrow',
        'assetInfo', 'debugData'],
  label: '', // unused: label comes from LABELS in license-actions.ts until Task 9
  scopes: ['organization', 'division', 'department', 'group'],
  matches: () => true,
  load: async (context) => {
    const { id, tile, scope, range, settings, inheritRange } = context;
    if (id === 'summary') return loadSummaryView(tile!, context); // keep existing helper, unexported, moved into this file
    const inputs = { view: id, row: tile!.row, range, settings, ...(inheritRange ? { inheritRange } : {}) };
    if (scope === 'organization' || id === 'utilization' || id === 'heatmap') {
      return { component: (await import('./license-detail')).LicenseDetail, inputs };
    }
    return { component: (await import('../group-details/group-details')).GroupDetails, inputs: { ...inputs, scope } };
  },
};
```
Move `loadSummaryView`'s body (unchanged) from `license-drilldown-loader.ts` into this file as a local helper.

- [ ] **Step 4: Wire it in; collapse `loadLicenseDrilldown` to a single call**

In `license-drilldown-loader.ts`, `loadLicenseDrilldown` becomes:
```ts
export const loadLicenseDrilldown: LicenseDrilldownLoader = (action, context) =>
  resolveDrilldown(ALL_DRILLDOWN_DESCRIPTORS, action, context);
```
where `ALL_DRILLDOWN_DESCRIPTORS` is the full list (`bundleDrilldown`, `configurationDrilldown`, `divisionDrilldown`, `departmentDrilldown`, `reservationDrilldown`, `detailDrilldown`). Delete `loadDetailOrGroupView`, `loadSummaryView`'s old location, and the top-of-function `supported.find(...)` legality check — legality is now `LICENSE_ACTIONS`/`CONFIGURATION_ACTIONS` in `license-actions.ts` filtering the action bar before a click can even happen, plus `matches()` at resolution time. (Historical note, added during the final branch-wide fix wave: `actionsForScope` was built here but never wired up as the action-bar filter — it was confirmed dead and deleted; `license-actions.ts`'s tables did that filtering job instead.)

- [ ] **Step 5: Run the full drilldown suites**

Run: `npx vitest run src/app/reports/license/bottom-reports/license-drilldown-components.spec.ts src/app/reports/license/bottom-reports/license-drilldown.spec.ts`
Expected: PASS, unchanged — all 19+ cases now resolve through descriptors exclusively.

- [ ] **Step 6: Commit**

```bash
git add src/app/reports/license/bottom-reports/detail/detail.drilldown-descriptor.ts src/app/reports/license/bottom-reports/license-drilldown-loader.ts
git commit -m "feat(license): migrate detail/group-details drilldowns to a self-registering descriptor"
```

---

### Task 9 (replanned after Task 8's review — see ledger ruling): harden the descriptor-vs-descriptor split; `license-actions.ts` stays as-is permanently

**Why this task changed:** Task 8's review found that the original Task 9 (delete `LICENSE_ACTIONS`/`CONFIGURATION_ACTIONS`, derive the action bar purely from `actionsForScope(ALL_DRILLDOWN_DESCRIPTORS, ...)`) cannot work: `detailDrilldown.matches` depends on both tables, keeping them creates a real circular import (`license-actions.ts` → `drilldown-registry.ts` → `detail.drilldown-descriptor.ts` → `license-actions.ts`), and `actionsForScope`'s coarse `scopes`-only filtering can't reproduce the real per-id-per-scope legality that `detailDrilldown`'s `matches()` now encodes (it would wrongly list ids like `history`/`qos` for `group` scope, and list `department` twice). Fixing that properly would mean reshaping `DrilldownDescriptor` and re-touching all six already-reviewed descriptor files from Tasks 5–8 — not worth it for a secondary goal (the plan's real goal, descriptor-driven *dispatch*, is already fully achieved). **Ruling: `license-actions.ts` (`LICENSE_ACTIONS`, `CONFIGURATION_ACTIONS`, `licenseActions()`) is not touched by this plan at all, permanently.** This task instead hardens the one real risk Task 8 introduced: the `department` id's eligibility is now split across two files (`department.drilldown-descriptor.ts`'s `matches` and `detail.drilldown-descriptor.ts`'s carve-out) with no shared test protecting the invariant that exactly one of them matches any given context.

**Files:**
- Create: `src/app/reports/license/bottom-reports/drilldown-registry.spec.ts`
- Modify: `src/app/reports/license/department/department.drilldown-descriptor.ts` (add a one-line comment cross-referencing the carve-out)
- Modify: `src/app/reports/license/bottom-reports/detail/detail.drilldown-descriptor.ts` (fix the stale `label: '' // unused ... until Task 9` comment — Task 9 no longer touches labels, so reword to explain `label` is simply unused for this multi-id descriptor; add the two missing test cases to `license-drilldown-components.spec.ts` or `license-drilldown-loader.spec.ts`, whichever already hosts similar cases)

**Interfaces:**
- Consumes: `ALL_DRILLDOWN_DESCRIPTORS` (from `drilldown-registry.ts`, Tasks 4–8), `LicenseScope`, `LicenseActionId`.
- Produces: nothing new consumed by later tasks — this is a hardening/test task.

- [ ] **Step 1: Write the registry-level invariant test**

In the new `drilldown-registry.spec.ts`:
```ts
import { ALL_DRILLDOWN_DESCRIPTORS } from './drilldown-registry';

const SCOPES = ['organization', 'division', 'department', 'group'] as const;
const INHERIT_RANGE = [undefined, false, true] as const;

describe('ALL_DRILLDOWN_DESCRIPTORS', () => {
  it('has at most one descriptor matching any (scope, configuration, inheritRange, id)', () => {
    const allIds = [...new Set(ALL_DRILLDOWN_DESCRIPTORS.flatMap((d) => d.ids))];
    for (const scope of SCOPES) {
      for (const configuration of [undefined, 'Some Config']) {
        for (const inheritRange of INHERIT_RANGE) {
          for (const id of allIds) {
            const context = { scope, tile: fixtureTile, rows: [fixtureRow], range: fixtureRange, settings: fixtureSettings, configuration, inheritRange, id };
            const matching = ALL_DRILLDOWN_DESCRIPTORS.filter((d) => d.ids.includes(id) && d.matches(context));
            expect(matching.length).toBeLessThanOrEqual(1);
          }
        }
      }
    }
  });
});
```
(Build `fixtureTile`/`fixtureRow`/`fixtureRange`/`fixtureSettings` the same way `license-drilldown-components.spec.ts` already does — reuse its existing fixtures via import rather than duplicating them, if they're exported; otherwise construct minimal equivalents.) This test does not call `resolveDrilldown` itself (that would need async handling per case) — it directly checks the `matches` invariant `resolveDrilldown` relies on, across the full combination space, which is the gap the reviewer identified.

- [ ] **Step 2: Run it to verify it passes against the current code**

Run: `npx ng test --watch=false --progress=false --include src/app/reports/license/bottom-reports/drilldown-registry.spec.ts`
Expected: PASS. If it fails, that means Task 8's `department` carve-out and Task 7's `departmentDrilldown.matches` are not exact logical complements for some combination — stop and investigate before proceeding; do not weaken the test to make it pass.

- [ ] **Step 3: Add the cross-reference comment and fix the stale comment**

In `department.drilldown-descriptor.ts`, add a one-line comment above `matches` noting that `detail.drilldown-descriptor.ts`'s carve-out for `'department'` must stay the exact logical complement of this predicate (point at the new `drilldown-registry.spec.ts` test by name). In `detail.drilldown-descriptor.ts`, reword the stale `label: '' // unused: label comes from LABELS in license-actions.ts until Task 9` comment to `label: '' // unused: this multi-id descriptor has no single label; LABELS in license-actions.ts remains the permanent source of display text` (no behavior change, comment only).

- [ ] **Step 4: Add the two missing test cases the reviewer flagged**

Add to whichever spec file already has similar cases for this descriptor pair (`license-drilldown-loader.spec.ts`'s `routes`-style `it.each`, or `license-drilldown-components.spec.ts`'s `preserves the parent calendar period` test, following its existing style):
- `(scope: 'division', action: 'department', inheritRange: false)` → explicit, not just the implicit "no `inheritRange` key" case already pinned — asserts the same `GroupDetails`/`view: 'department'`/`scope: 'division'` result as the undefined case.
- `(scope: 'organization', action: 'department', inheritRange: true)` → asserts the Department breakdown page opens WITHOUT `parentDivision: true` in its inputs (i.e. `inheritRange` being true doesn't change organization-scope behavior, only division-scope behavior).

- [ ] **Step 5: Run the full drilldown-adjacent suite as a regression pass**

Run: `npx ng test --watch=false --progress=false --include src/app/reports/license/bottom-reports`
Expected: PASS, all files, including the two new cases and the new invariant test.

- [ ] **Step 6: Commit**

```bash
git add src/app/reports/license/bottom-reports/drilldown-registry.spec.ts src/app/reports/license/department/department.drilldown-descriptor.ts src/app/reports/license/bottom-reports/detail/detail.drilldown-descriptor.ts src/app/reports/license/bottom-reports/license-drilldown-loader.spec.ts src/app/reports/license/bottom-reports/license-drilldown-components.spec.ts
git commit -m "test(license): harden the department descriptor split and fix a stale comment"
```

---

### Task 10: Full regression pass and cleanup check

**Files:**
- No new files expected; this task only runs verification and removes any now-dead code Tasks 1–9 left behind (the `assertNoDuplicateReportKeys` export must stay — it's used by `buildReportRegistry` and has its own passing test from Task 1).

**Interfaces:**
- Consumes: everything above.
- Produces: nothing new — this is the final verification task.

- [ ] **Step 1: Run the full unit test suite**

Run: `npx vitest run`
Expected: PASS, zero failures, zero skipped tests that were passing before this plan started.

- [ ] **Step 2: Run the project's lint/typecheck**

Run: `npx ng lint` (or the project's existing lint script — check `package.json` `scripts` for the exact name) and `npx tsc --noEmit` (or the project's build check).
Expected: PASS, zero new errors.

- [ ] **Step 3: Grep for dead references to deleted symbols**

Run: `grep -rn "loadBundleView\|loadConfigurationView\|loadBreakdownView\|loadDetailOrGroupView\|BREAKDOWN_REPORTS\|REPORT_ENTRIES" src/app`
Expected: no matches (everything was deleted in Tasks 3, 5–8) — if any remain, remove them.

Note: `LICENSE_ACTIONS` and `CONFIGURATION_ACTIONS` are NOT in this list — per the Task 9 ruling (`license-actions.ts` stays permanently untouched), those two tables are still live production code, not dead code. Do not remove them.

- [ ] **Step 4: Manually smoke-check one report from each migrated family in the running app**

Start the app (`npm start` or the project's existing dev script), open a License report, and click through: a top-level menu report (e.g. User), an organization drilldown (Summary), a configuration-mode drilldown (Compare, if reachable from the UI), a breakdown drilldown (Division), and Bundle. Confirm each opens the same screen it did before this plan started.

- [ ] **Step 5: Commit** (only if Step 3 found anything to remove; otherwise this task produces no diff)

```bash
git add -A
git commit -m "chore(reports): remove dead dispatch code left over from descriptor migration"
```
