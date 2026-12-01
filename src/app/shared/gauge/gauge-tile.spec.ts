import { instance } from '../../../testing/instances';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { provideHighchartsCharts } from '../charts/highcharts.config';
import { BAND_COLORS, BandLimits } from '../filters/usage-band-filter';
import { GaugeStat, GaugeTile } from './gauge-tile';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-gauge-tile-host',
  imports: [GaugeTile],
  template: `
    <app-gauge-tile [title]="title" [percent]="percent" [limits]="limits" [stats]="stats" />
  `,
})
class HostComponent {
  title = 'ORACLE, srv-01, Design Suite';
  percent = 72;
  limits: BandLimits = { lowBelow: 60, highFrom: 80 };
  stats: GaugeStat[] = [
    { label: 'Percentage', value: '72', highlightUsage: true },
    { label: 'Value', value: '1,204' },
  ];
}

describe('GaugeTile', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHighchartsCharts()] });
  });

  it('shows the title and every stat it is given', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;

    expect(element.querySelector('.gauge-tile-title')?.textContent).toContain(
      'ORACLE, srv-01, Design Suite',
    );

    const stats = Array.from(element.querySelectorAll('.gauge-tile-stat'));
    expect(stats).toHaveLength(2);
    expect(stats[0].textContent).toContain('72');
    expect(stats[0].textContent).toContain('Percentage');
    expect(stats[1].textContent).toContain('1,204');
    expect(stats[1].textContent).toContain('Value');
  });

  it('renders the gauge for the same percentage it was given', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;

    expect(element.querySelector('.gauge-value')?.textContent).toBe('72%');
  });

  it('highlights the percentage stat with the usage color and removes the header', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const tile = instance(fixture.nativeElement.querySelector('app-gauge-tile'), HTMLElement);

    expect(tile.querySelector('.gauge-tile-header')).toBeNull();
    const highlightedStats = tile.querySelectorAll('.gauge-tile-stat-usage');
    expect(highlightedStats).toHaveLength(1);
    expect(highlightedStats[0].querySelector('dt')?.textContent).toBe('Percentage');
    expect(tile.style.getPropertyValue('--tile-accent')).toBe(BAND_COLORS.medium);
  });
});
