import type { UserMenu } from '../../../core/models';

export function orderedScreens(screens: readonly UserMenu[]): UserMenu[] {
  return [...screens].sort((first, second) =>
    first.subMenuName.localeCompare(second.subMenuName, undefined, { sensitivity: 'base' }),
  );
}
