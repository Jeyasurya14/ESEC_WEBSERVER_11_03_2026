import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  input,
  linkedSignal,
  output,
  viewChild,
} from '@angular/core';
import { UserMenu } from '../../../core/models';
import { inputValue } from '../../../shared/utils/input-value';
import { hasReport } from '../../../reports/report-registry';
import { orderedScreens } from './panel-screens';

@Component({
  selector: 'app-sidebar-panel',
  templateUrl: './sidebar-panel.component.html',
  styleUrl: './sidebar-panel.component.scss',
  host: {
    '[class.is-open]': 'isOpen()',
    '[style.--panel-offset-top.px]': 'panelTop()',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SidebarPanelComponent {
  readonly isOpen = input(false);
  readonly panelTop = input(0);
  readonly title = input('');
  readonly icon = input('assets/icons/flaticon/folder.svg');
  readonly screens = input<readonly UserMenu[]>([]);
  readonly selectedMenu = input<UserMenu | null>(null);
  readonly screenSelected = output<UserMenu>();
  readonly closed = output<void>();
  private readonly filter = viewChild<ElementRef<HTMLInputElement>>('filter');
  private readonly panel = computed(() => ({ open: this.isOpen(), title: this.title() }));
  readonly filterText = linkedSignal({ source: this.panel, computation: () => '' });
  private readonly orderedScreens = computed(() => orderedScreens(this.screens()));

  readonly filteredScreens = computed(() => {
    const searchText = this.filterText().trim().toLowerCase();

    return this.orderedScreens().filter((screen) => {
      return screen.subMenuName.toLowerCase().includes(searchText);
    });
  });
  protected readonly hasReport = hasReport;

  constructor() {
    afterRenderEffect(() => {
      if (this.panel().open) this.filter()?.nativeElement.focus({ preventScroll: true });
    });
  }

  updateFilter(event: Event): void {
    this.filterText.set(inputValue(event));
  }

  selectScreen(screen: UserMenu): void {
    this.screenSelected.emit(screen);
  }
}
