import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  viewChild,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { UserMenu } from '../../../core/models';
import { SidebarPanelComponent } from '../sidebar-panel/sidebar-panel.component';
import {
  DEFAULT_MODULE_ICON,
  LICENSE_MANAGER_MENU,
  LICENSE_MANAGER_SHORTCUTS,
  MODULE_ICONS,
  PANEL_BOTTOM_GAP_PX,
  PANEL_HEIGHT_PX,
  PANEL_HEADER_PX,
  PANEL_ROW_PX,
} from './sidebar.config';

@Component({
  selector: 'app-sidebar',
  imports: [SidebarPanelComponent],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'dismissSidebarOnEscape()',
    '(window:resize)': 'dismissPanel()',
    '(document:click)': 'dismissSidebarOnOutsideClick($event)',
  },
})
export class SidebarComponent {
  private readonly element = inject(ElementRef<HTMLElement>);
  private readonly sidebar = viewChild<ElementRef<HTMLElement>>('sidebar');
  private panelTrigger?: HTMLButtonElement;

  readonly modules = input<string[]>([]);
  readonly menus = input<UserMenu[]>([]);
  readonly selectedMenu = input<UserMenu | null>(null);
  readonly menuSelected = output<UserMenu>();

  readonly licenseManagerMenu = LICENSE_MANAGER_MENU;
  readonly panelModule = signal('');
  readonly panelTop = signal(0);

  readonly moduleScreens = computed(() => {
    return this.menus().filter((menu) => menu.mainMenuName === this.panelModule());
  });
  readonly panelOpen = computed(() => this.moduleScreens().length > 0);

  private readonly licenseMenus = computed(() => {
    const menus = new Map<string, UserMenu>();
    for (const menu of this.menus()) {
      if (menu.mainMenuName === LICENSE_MANAGER_MENU && !menus.has(menu.subMenuName))
        menus.set(menu.subMenuName, menu);
    }
    return menus;
  });
  readonly shortcuts = computed(() =>
    LICENSE_MANAGER_SHORTCUTS.flatMap(({ letter, title, screen }) => {
      const menu = this.licenseMenus().get(screen);
      return menu ? [{ letter, title, menu }] : [];
    }),
  );

  getIcon(moduleName: string): string {
    const filename = MODULE_ICONS[moduleName] ?? DEFAULT_MODULE_ICON;
    return `assets/icons/flaticon/${filename}.svg`;
  }

  openModule(moduleName: string, button: HTMLButtonElement): void {
    const sidebar = this.sidebar()?.nativeElement;

    if (!sidebar) {
      return;
    }
    if (this.panelModule() === moduleName) {
      this.closePanel();
      return;
    }

    this.panelModule.set(moduleName);
    const desiredHeight = Math.min(
      PANEL_HEIGHT_PX,
      PANEL_HEADER_PX + this.moduleScreens().length * PANEL_ROW_PX,
    );
    const buttonTop = button.getBoundingClientRect().top - sidebar.getBoundingClientRect().top;
    const lowestTop = Math.max(0, sidebar.clientHeight - desiredHeight - PANEL_BOTTOM_GAP_PX);
    this.panelTop.set(Math.max(0, Math.min(buttonTop, lowestTop)));
    this.panelTrigger = button;
  }

  selectSidebarReport(menu: UserMenu): void {
    this.menuSelected.emit(menu);
    if (this.panelOpen()) this.closePanel();
  }

  closePanel(): void {
    this.panelTrigger?.focus();
    this.dismissPanel();
  }

  dismissSidebarOnEscape(): void {
    if (this.panelOpen()) {
      this.closePanel();
    }
  }

  dismissPanel(): void {
    this.panelModule.set('');
    this.panelTrigger = undefined;
  }

  dismissSidebarOnOutsideClick(event: MouseEvent): void {
    if (!(event.target instanceof Node) || !this.element.nativeElement.contains(event.target)) {
      this.dismissPanel();
    }
  }
}
