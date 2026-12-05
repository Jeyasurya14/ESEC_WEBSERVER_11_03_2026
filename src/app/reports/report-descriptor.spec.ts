import { describe, expect, it } from 'vitest';
import { buildReportRegistry } from './report-descriptor';

class FakeComponent {}
class OtherComponent {}

describe('buildReportRegistry', () => {
  it('maps every menu a descriptor declares to its loader', async () => {
    const load = async () => FakeComponent;
    const map = buildReportRegistry(
      [
        {
          menus: [
            { mainMenuName: 'A', subMenuName: 'One' },
            { mainMenuName: 'A', subMenuName: 'Two' },
          ],
          load,
        },
      ],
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
