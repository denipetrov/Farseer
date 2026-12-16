import { afterEach, describe, expect, it } from 'vitest';
import { GAME_DATA } from '@/test/gameData';
import { classIconUrl } from './classes';
import { applyLiveClassColors, liveClassColorCss } from './classColors';
import { applyGameData } from './gameData';
import { specIconUrl } from './specs';

const BLIZZARD = 'https://render.worldofwarcraft.com/us/icons/56/';

// A class Blizzard adds after the last deploy: no art, no palette colour
const withNewClass = () =>
  applyGameData({
    classes: {
      ...GAME_DATA.classesAndSpecs,
      classes: [
        ...GAME_DATA.classesAndSpecs.classes.map((c) => ({ ...c, color: '#123456' })),
        {
          id: 14,
          slug: 'spellweaver',
          name: 'Spell Weaver',
          color: '#5a8fd2',
          iconUrl: `${BLIZZARD}classicon_spellweaver.jpg`,
          specs: [
            {
              id: 1500,
              slug: 'arcanist',
              name: 'Arcanist',
              role: 'dps',
              subRole: null,
              heroTalents: [],
              iconUrl: `${BLIZZARD}spell_arcanist.jpg`,
            },
          ],
        },
      ],
    } as typeof GAME_DATA.classesAndSpecs,
  });

describe('a class added since the last deploy', () => {
  afterEach(() => {
    applyGameData({ classes: GAME_DATA.classesAndSpecs });
    document.getElementById('live-class-colors')?.remove();
  });

  it("shows Blizzard's icons until its art ships", () => {
    withNewClass();
    expect(classIconUrl(14, { style: 'modern' })).toBe(`${BLIZZARD}classicon_spellweaver.jpg`);
    expect(specIconUrl(1500)).toBe(`${BLIZZARD}spell_arcanist.jpg`);
    // Own art first
    expect(classIconUrl(8, { style: 'modern' })).not.toContain(BLIZZARD);
  });

  it("gets Soulseeker's colour; the built-in classes keep theirs", () => {
    withNewClass();
    expect(liveClassColorCss()).toBe(
      ":root { --color-class-spell-weaver: #5a8fd2; }\n:root [data-class-color='spell-weaver'] { color: var(--color-class-spell-weaver); }",
    );
    applyLiveClassColors();
    expect(document.getElementById('live-class-colors')?.textContent).toContain('spell-weaver');
  });

  it('writes nothing while every class is built in', () => {
    expect(liveClassColorCss()).toBe('');
  });
});
