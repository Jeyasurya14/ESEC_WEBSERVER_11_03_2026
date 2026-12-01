import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { LoginService } from '../../../core/auth/login.service';
import type { UserMenu } from '../../../core/models';
import { hasReport } from '../../../reports/report-registry';
import { inputValue } from '../../../shared/utils/input-value';
import { orderedScreens } from '../sidebar-panel/panel-screens';
import { DEFAULT_MODULE_ICON, MODULE_ICONS } from '../sidebar/sidebar.config';

@Component({
  selector: 'app-report-directory',
  templateUrl: './report-directory.html',
  styleUrl: './report-directory.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReportDirectory {
  private readonly login = inject(LoginService);
  readonly openReport = input.required<(menu: UserMenu) => Promise<void>>();
  protected readonly search = signal('');
  protected readonly inputValue = inputValue;
  protected readonly groups = computed(() => {
    const groups = new Map<string, UserMenu[]>();
    for (const menu of this.login.menus()) {
      if (!hasReport(menu)) continue;
      const screens = groups.get(menu.mainMenuName);
      if (screens) screens.push(menu);
      else groups.set(menu.mainMenuName, [menu]);
    }
    return Array.from(groups, ([module, screens]) => ({
      module,
      icon: `url('assets/icons/flaticon/${MODULE_ICONS[module] ?? DEFAULT_MODULE_ICON}.svg')`,
      screens: orderedScreens(screens),
    })).sort((first, second) => first.module.localeCompare(second.module));
  });

  protected readonly selectedModule = linkedSignal({
    source: this.groups,
    computation: (groups, previous): string => {
      const selected = previous?.value ?? '';
      return groups.some((group) => group.module === selected) ? selected : '';
    },
  });

  protected readonly results = computed(() => {
    const search = this.search().trim().toLowerCase();
    const selected = this.selectedModule();
    return this.groups().flatMap((group) => {
      if (selected && group.module !== selected) return [];
      if (!search || group.module.toLowerCase().includes(search)) return [group];
      const screens = group.screens.filter((screen) =>
        screen.subMenuName.toLowerCase().includes(search),
      );
      return screens.length ? [{ ...group, screens }] : [];
    });
  });
}
