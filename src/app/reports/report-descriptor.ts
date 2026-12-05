import { Type } from '@angular/core';

export interface ReportDescriptor {
  menus: ReadonlyArray<{ mainMenuName: string; subMenuName: string }>;
  load: () => Promise<Type<unknown>>;
}

export function buildReportRegistry(
  descriptors: readonly ReportDescriptor[],
  legacyEntries: ReadonlyArray<[string, () => Promise<Type<unknown>>]>,
): Map<string, () => Promise<Type<unknown>>> {
  const registry = new Map<string, () => Promise<Type<unknown>>>();

  for (const descriptor of descriptors) {
    for (const { mainMenuName, subMenuName } of descriptor.menus) {
      const key = `${mainMenuName}/${subMenuName}`;
      if (registry.has(key)) {
        throw new Error(
          'report-registry.ts registers the same report key twice - check report descriptors.',
        );
      }
      registry.set(key, descriptor.load);
    }
  }

  for (const [key, load] of legacyEntries) {
    if (!registry.has(key)) {
      registry.set(key, load);
    }
  }

  return registry;
}
