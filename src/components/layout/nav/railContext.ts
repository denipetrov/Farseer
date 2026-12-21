import { createContext, useContext } from 'react';

/** The menu as a rail of icons (`SideBar`); the default is the full menu (the phone's drawer) */
export interface Rail {
  /** Only the icons are shown */
  collapsed: boolean;
  /** Opens the full menu over the page */
  expand: () => void;
}

export const RailContext = createContext<Rail>({ collapsed: false, expand: () => undefined });

export const useRail = () => useContext(RailContext);
