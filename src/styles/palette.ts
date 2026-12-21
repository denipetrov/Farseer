/**
 * Raw colour palette — the single source of hex values.
 * Components should NOT import this directly; use the CSS variables
 * defined in `tokens.css` (e.g. `var(--color-text)`) instead.
 */
export const palette = {
  neutral: {
    // "Noir" (the user, 2026-12-18, after oxiinstruments.com): near-black and pure grey, no
    // tint; panels barely lift off the page and a thin border separates them. The text greys
    // keep the old blue-greys' luminance, so contrast is unchanged.
    950: '#000000',
    900: '#020202', // app background
    850: '#060606',
    800: '#0a0a0a', // surfaces
    750: '#101010',
    700: '#141414', // raised surfaces / hover
    600: '#282828', // borders
    500: '#4e4e4e',
    400: '#757575',
    300: '#939393', // muted text
    200: '#b9b9b9',
    100: '#ececec', // primary text
    0: '#ffffff', // highlight text
  },
  /*
   * Faction colours, sampled from the faction emblems (src/assets/icons/factions).
   * 700 is the emblem colour itself; the other steps are lighter, so they show on the dark
   * background (Alliance's in a royal-blue hue).
   */
  horde: {
    // Darker for the Noir background (the user, 2026-12-18: "dark red"; was #cc0000)
    300: '#f07070', // text/links on dark (7.2:1)
    400: '#bd1212',
    500: '#990000', // accent: 2.3:1 on bg (outlines), white text on it 8.9:1
    600: '#800000',
    700: '#930000', // emblem red
    900: '#1c0000',
  },
  alliance: {
    // Dark royal blue for the Noir background (the user, 2026-12-18; was #0062cc)
    300: '#8eaaf5', // text/links on dark (9.1:1)
    400: '#2a54c4',
    500: '#183a9e', // accent: 2.1:1 on bg (outlines), white text on it 9.8:1
    600: '#132f82',
    700: '#002853', // emblem blue
    900: '#07112e',
  },
  /* Emblem trims: Alliance frames in gold, Horde in silver (see `factionTrim`) */
  gold: {
    300: '#e6bf4a',
    400: '#d19f0b', // emblem highlight
    500: '#b67b11', // emblem gold
    600: '#a9610e', // emblem shadow
    700: '#4a330c', // outlines (--color-trim-muted): dimmed for Noir, 2026-12-18 (was #6b4a10)
    900: '#2a1d07',
  },
  silver: {
    300: '#d6d1ce',
    400: '#b0aaa7', // emblem highlight
    500: '#8f8986',
    600: '#746e6c', // emblem silver
    700: '#363332', // outlines (--color-trim-muted): dimmed for Noir, 2026-12-18 (was #4d4947)
    900: '#1f1d1d',
  },
  status: {
    success: '#3fb950',
    warning: '#d29922',
    danger: '#f85149',
    info: '#58a6ff',
  },
  /** In-game item quality colours */
  quality: {
    poor: '#9d9d9d',
    common: '#ffffff',
    uncommon: '#1eff00',
    rare: '#0070dd',
    epic: '#a335ee',
    legendary: '#ff8000',
    artifact: '#e6cc80',
    heirloom: '#00ccff',
  },
  /** In-game tooltip colours: a spell's description is gold (Wowhead's `.q`) */
  tooltip: {
    description: '#ffd100',
  },
  /** In-game class colours */
  class: {
    deathKnight: '#c41e3a',
    demonHunter: '#a330c9',
    druid: '#ff7c0a',
    evoker: '#33937f',
    hunter: '#aad372',
    mage: '#3fc7eb',
    monk: '#00ff98',
    paladin: '#f48cba',
    priest: '#ffffff',
    rogue: '#fff468',
    shaman: '#0070dd',
    warlock: '#8788ee',
    warrior: '#c69b6d',
  },
  /**
   * Rated PvP ranks (pvpRank.ts): each rankedpvp icon's main tone, lightened to read on the
   * panels (contrast 5.8–11 : 1 on the surface), picked 2026-11-26.
   */
  rank: {
    unranked: '#b8927f',
    combatant: '#c3c8d0',
    challenger: '#e2b85b',
    rival: '#a9cdef',
    duelist: '#4cb0f0',
    elite: '#b47cf2',
    gladiator: '#ffc53d',
    rankOne: '#ff8a24',
  },
  /** Ladder roles, as in the user's Rank One example (2026-11-27): the role split's bars */
  role: {
    melee: '#f0524f',
    ranged: '#58a6ff',
    healer: '#3fb950',
    tank: '#d07cf2',
  },
  /**
   * Tier list rows (the user's chart, 2026-12-21: the classic tier-list pastels, S red to D
   * cyan; its F, violet #7f7fff, is not used), all light, so the letters on them are dark
   */
  tier: {
    s: '#ff7f7f',
    a: '#ffbf7f',
    b: '#ffff7f',
    c: '#7fff7f',
    d: '#7fffff',
  },
  /**
   * One hue, light to dark, for ordered series (the cutoff chart's percentiles); passes the
   * dataviz validator's ordinal checks on the surface
   */
  ordinal: ['#e3efff', '#b7d3f9', '#8bb8f3', '#629dea', '#3f82dc', '#2c69bd'],
  /**
   * Faction colours for text on the dark surfaces (a guild's name): the emblems' red and
   * blue, lightened to read (both over 5:1 on the surface)
   */
  factionText: {
    horde: '#ff5f57',
    alliance: '#5ea1ff',
  },
  /**
   * The shared button's face (src/styles/button.module.css; the user's design, 2026-12-18):
   * a charcoal pill lit from above, a little lighter on hover, darker when selected (it sits
   * on its lit plate then)
   */
  button: {
    faceTop: '#2a2a2a',
    faceBottom: '#161616',
    hoverTop: '#303030',
    hoverBottom: '#1a1a1a',
    selectedTop: '#232323',
    selectedBottom: '#121212',
  },
  /**
   * Talent trees, as in game: a node picked with every rank (gold), with ranks left
   * (green), not picked (grey); links take the colour of their state
   */
  /**
   * The detailed gear's accents: gems (and versatility) in a light blue that reads on the
   * dark surfaces (rare quality's own blue does not), embellishments in the tooltip gold
   */
  gear: {
    gem: '#71a7ff',
    embellishment: '#ffd100',
  },
  talent: {
    picked: '#ffd100',
    partial: '#1eff00',
    open: '#5a5a5a',
  },
} as const;

export type Faction = 'horde' | 'alliance';

/** The metal each faction's emblem is framed in: used for borders and outlines. */
export const factionTrim = { alliance: 'gold', horde: 'silver' } as const satisfies Record<
  Faction,
  'gold' | 'silver'
>;
