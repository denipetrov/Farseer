import { createContext, useContext } from 'react';

/** Which side of a character the overlay or page shows */
export type CharacterMode = 'pvp' | 'pve';

/** A character, by region, realm slug and name */
export interface CharacterRef {
  region: string;
  realm: string;
  name: string;
}

/** Opens the character overlay (the layout's provider); null outside it */
export const OverlayContext = createContext<
  ((who: CharacterRef, mode: CharacterMode) => void) | null
>(null);

/**
 * Inside the overlay: shows the same character's other side in place (the views' PvP / PvE
 * switch); null on a page, where the switch goes to the other page instead
 */
export const OverlaySwitchContext = createContext<((mode: CharacterMode) => void) | null>(null);

export const useOverlaySwitch = () => useContext(OverlaySwitchContext);
