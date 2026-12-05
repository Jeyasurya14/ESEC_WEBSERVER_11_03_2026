# Self-registering report descriptors (Approach B)

## Intent and why

Today a new report has to be wired into two separate, hand-maintained
dispatch points:

1. **Top-level registry** — [`src/app/reports/report-registry.ts`](../../../src/app/reports/report-registry.ts):
   a flat array mapping `"MAIN MENU/SUB MENU"` strings to a lazy
   `() => import(...)` loader. This is what `TabService.open()` uses when
   a sidebar menu item is clicked.
2. **License drilldown dispatch** — split across three files under
   [`src/app/reports/license/bottom-reports/`](../../../src/app/reports/license/bottom-reports/):
   `license-actions.ts` (which action ids are legal for which scope),
   `license-drilldown-loader.ts` (a hand-written switch mapping
   action+scope+context to a component + inputs), and
   `license-drilldown.ts` (the component that drives the above and opens
   the result as a new tab).

Both are correct and already lazy-loaded, but adding a new report means
editing shared central files that know about every other report, and the
~22 `bottom-reports/*` folders are organized by business action name, not
by what they are, which makes the dispatch logic hard to trace.

Goal: make adding a new report **a self-contained, additive change** — a
new folder plus one import line in a barrel file — for both registries,
without changing what any existing report actually does.

## Goals

- Adding a new top-level report = new folder under `reports/<area>/` +
  one small descriptor file + one import line in that area's barrel.
- Adding a new license drilldown report (a new `bottom-reports/*` entry)
  = same shape: new folder + descriptor file + one barrel import line.
- The descriptor, not a central switch, owns the logic for "is this the
  right component for this click" — central files only aggregate
  descriptors and pick the first match.
- No behavior change: every existing menu click / drilldown click opens
  exactly the component + inputs it opens today. This is a refactor of
  *dispatch*, not of report logic.
- Migration happens incrementally, folder by folder, with old and new
  dispatch coexisting during the transition (strangler-fig style) so the
  app is never in a broken intermediate state and each folder's migration
  can be its own small, reviewable change.

## Non-goals

- Not touching the tab system (`TabService`, `TabsComponent`,
  `NgComponentOutlet` injection) — it already works well and isn't what
  was reported as hard to follow.
- Not switching to Angular Router / URL-addressable reports. The tab UX
  (many reports open at once, pin/close/reorder) is an intentional
  product choice, not an artifact of the dispatch code.
- Not rewriting any report component's internal logic, queries, or
  templates. Business logic inside `organization.ts`, `qos-report.ts`,
  etc. is untouched; only *how they get selected and loaded* changes.
- Not applying this to non-license report areas (`dashboard/`,
  `my-reports/`) beyond giving them the same top-level registry
  mechanism — they don't have a drilldown dispatch problem to solve.

## Anti-goals

- No build-time auto-discovery / codegen (that was Approach C, rejected:
  it would make "what reports exist" less greppable, trading away the
  clarity this refactor is for).
- No big-bang rewrite that migrates all 22 bottom-report folders and all
  ~15 top-level entries in one change. Each folder's migration is a
  separate, independently revertable step.
- No silent behavior drift: the specific component + inputs opened for a
  given scope/action/context combination must stay identical pre- and
  post-migration for every existing case. This gets verified per folder,
  not assumed.

## Constraints

- Angular 21, standalone components, OnPush, signals — matches existing
  code style; descriptors are plain objects/functions, not a new DI
  abstraction, to keep lazy-loading (`() => import(...)`) working
  unchanged.
- Existing spec files that assert current dispatch behavior
  (`report-registry.spec.ts`, `license-migration.spec.ts`,
  `license-drilldown-components.spec.ts`, `license-actions.spec.ts`,
  `license-drilldown.spec.ts`) must keep passing, or be updated to assert
  the same outcomes through the new mechanism — never deleted to make a
  migration easier.
- `assertNoDuplicateReportKeys`-style validation must be preserved: it
  must still be impossible for two descriptors to silently claim the same
  menu key (top-level) or the same scope+action (drilldown) without a
  thrown error at module load.

## Approaches considered

- **A — Clean up the central tables, keep the switch-based dispatch.**
  Lowest risk, but adding a report still means editing shared central
  files. Rejected: doesn't meet the "easy drop-in" goal.
- **B — Self-registering descriptors, one barrel import per report
  (chosen).** Each report folder exports a small descriptor describing
  its own eligibility and its own lazy loader; a barrel file aggregates
  descriptors into a list; the central registry becomes "find the first
  matching descriptor" instead of a hand-maintained switch. Same shape as
  how NestJS modules or VS Code extensions self-register. No new build
  tooling required.
- **C — Full auto-discovery via a generated/globbed barrel.** True
  zero-touch drop-in, but needs a codegen step and makes report
  inventory less greppable. Rejected for now as a readability tradeoff
  not worth making; **C remains available as a follow-up** once B is in
  place and stable, since it's an additive change to the barrel-building
  mechanism only — it would not require touching descriptors again.

## Design (decided)

### Top-level registry

Each report folder (e.g. `reports/license/organization/`) adds a sibling
file `organization.descriptor.ts`:

```ts
import type { ReportDescriptor } from '../../report-descriptor';

export const organizationReport: ReportDescriptor = {
  menus: [{ mainMenuName: 'LICENSE', subMenuName: 'Organization' }],
  load: () => import('./organization').then((m) => m.Organization),
};
```

`ReportDescriptor.menus` is an array (not a single key) to cover today's
many-to-one cases (`MY REPORTS/Server|Feature|Division|Department|Group`
all loading `MyLicenseReport`; `DASHBOARD/Configuration|Division|Department`
all loading `DashboardLicense`) without special-casing them.

`reports/report-registry.ts` shrinks to:

```ts
import { ALL_REPORT_DESCRIPTORS } from './reports.barrel';

export function hasReport(menu: UserMenu): boolean { /* look up in ALL_REPORT_DESCRIPTORS */ }
export async function loadReport(menu: UserMenu): Promise<Type<unknown>> { /* same, via descriptor.load() */ }
```

`reports/reports.barrel.ts` is the one file touched per new top-level
report: it imports every `*.descriptor.ts` and concatenates them into
`ALL_REPORT_DESCRIPTORS`, with a duplicate-menu-key check at module load
(same guarantee `assertNoDuplicateReportKeys` gives today).

### License drilldown dispatch

Each `bottom-reports/<name>/` folder adds a sibling
`<name>.descriptor.ts` exporting:

```ts
export interface DrilldownDescriptor {
  id: LicenseActionId;                       // e.g. 'qos'
  label: string;
  scopes: readonly LicenseScope[];            // which of organization/division/department/group offer this action
  matches(context: LicenseDrilldownContext): boolean;   // eligibility beyond scope (e.g. configuration-mode-only, needs tile, parentDivision rules)
  load(context: LicenseDrilldownContext): Promise<LicenseDrilldownView>;
}
```

This absorbs the three special-case functions in today's
`license-drilldown-loader.ts` (`loadBreakdownView`,
`loadConfigurationView`, `loadDetailOrGroupView`) — each becomes that
report folder's own `matches`/`load`, instead of a central function that
has to know about every report. `license-actions.ts`'s per-scope allow
lists and `license-drilldown-loader.ts`'s switch are replaced by one
`bottom-reports/registry.ts` barrel that imports every descriptor and:

- derives the actions shown in the action bar for a given scope by
  filtering descriptors on `scopes.includes(scope)`
- resolves a click by finding the first descriptor whose `id` matches
  the selected action and whose `matches(context)` is true, then calling
  its `load(context)`

`license-drilldown.ts` keeps its current responsibilities (selected
action state, loading/error state, opening the result as a tab via
`TabService`) — it only swaps its two imports (`licenseActions`,
`loadLicenseDrilldown`) for the new registry's equivalents.

### Migration strategy (strangler fig)

1. Build the shared descriptor types + both barrel files, with the
   barrels able to hold **zero** descriptors to start (registry falls
   through to the existing legacy tables for anything not yet migrated).
2. Migrate one pilot folder in each registry first (e.g. `LICENSE/User`
   top-level, `qos` drilldown) to prove the mechanism end-to-end,
   including updating that folder's existing spec to assert through the
   new path.
3. Migrate the rest of the top-level entries and the remaining 21
   `bottom-reports/*` folders one at a time (or in small related
   batches — e.g. the `division`/`department`/`reservation` breakdown
   trio together, since they share the `inheritRange`/`parentDivision`
   rule today).
4. Once every entry is migrated, delete the legacy tables
   (`license-actions.ts`'s allow-lists, the switch in
   `license-drilldown-loader.ts`, the old `REPORT_ENTRIES` array) and the
   fallback path in the barrels.

Each step in 2-3 is independently shippable and revertable; the app is
fully working after every single step.

## Resolved during builder check

A fresh-eyes review of this doc raised four points where a wrong guess
would have changed the structure. Resolved here rather than left open,
since none of them change what gets built from the user's point of
view — only how the descriptors are shaped internally:

- **One descriptor can cover several action IDs.** `loadDetailOrGroupView`
  today routes ~10 action ids (history, qos, heatmap, month, date, hours,
  usage, checkoutUser, longDuration, denial, borrow) through just two
  components (`LicenseDetail` / `GroupDetails`) by scope, not by a
  per-action rule. Giving each of those ids its own descriptor file would
  mean ~10 near-duplicate files. Instead, `DrilldownDescriptor.id` becomes
  `ids: readonly LicenseActionId[]` — one descriptor, one folder, several
  ids — matching how these reports actually share a component today.
  Folders that genuinely are one id to one component (`qos`, `heatmap`,
  `summary`, ...) just pass a one-element array.
- **Configuration mode is a pseudo-scope, not a context flag.** Today,
  turning on configuration mode *replaces* the scope's action list
  wholesale (`CONFIGURATION_ACTIONS` instead of `LICENSE_ACTIONS[scope]`).
  `DrilldownDescriptor.scopes` is typed
  `readonly (LicenseScope | 'configuration')[]`. The action bar is derived
  by filtering on `scopes.includes('configuration')` when configuration
  mode is active, or `scopes.includes(scope)` otherwise — this reproduces
  today's wholesale-replacement behavior without a separate flag.
- **Match uniqueness is enforced, not assumed.** Today's dispatch is a
  hard-coded fallthrough chain (bundle → configuration → summary →
  breakdown → detail/group), where order does real work. Descriptor
  `matches()` functions must be written to be mutually exclusive for a
  given id; the registry asserts this at resolution time — if zero or
  more than one descriptor matches a given `(id, context)`, it throws
  (same spirit as today's `assertNoDuplicateReportKeys`, but checked at
  dispatch time since eligibility depends on runtime context, not just a
  static key). This makes an authoring mistake loud immediately instead
  of silently depending on barrel array order — most important during
  the strangler-fig window where legacy and new dispatch coexist.
- **Breakdown folders (division/department/group) get two small
  descriptor files, not a split registry.** `reports/license/division/`
  (etc.) needs both a top-level descriptor (menu click opens it directly)
  and a drilldown descriptor (organization breakdown click opens it via
  `bottom-reports`). Both live in that same folder —
  `division.descriptor.ts` and `division.drilldown-descriptor.ts` — so
  "one report = one folder" still holds; it's just two small files for
  the handful of reports that are reachable both ways.

## What's left to the builder

- Exact TypeScript shape of `ReportDescriptor` / `DrilldownDescriptor`
  (the sketches above are illustrative, not final signatures) and where
  the shared types live (`reports/report-descriptor.ts` and
  `reports/license/bottom-reports/drilldown-descriptor.ts` are reasonable
  defaults).
- Which folder is the pilot for each registry (suggest `LICENSE/User` and
  `qos`, as they're self-contained with no breakdown special-casing) —
  can be swapped for whatever's least risky to start with.
- Whether `scopes` on `DrilldownDescriptor` stays a static array or
  becomes part of `matches()` too (static array is simpler and matches
  today's `LICENSE_ACTIONS` table shape, recommended default).
- Order and batching of the remaining 21 folder migrations — group by
  shared special-case logic (see step 3) rather than alphabetically.
- Exact wording/location of the duplicate-key validation error messages
  (match today's tone in `assertNoDuplicateReportKeys`).
