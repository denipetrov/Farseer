import { Link } from '@tanstack/react-router';
import { useContext, useMemo, type MouseEvent, type ReactNode } from 'react';
import { useSite } from '@/lib/site/site';
import { RollText } from '@/components/ui/RollText/RollText';
import { shownName } from '@/lib/character/characterNames';
import { OverlayContext, type CharacterRef, type OverlayMode } from './characterOverlayContext';

/**
 * A desktop (the user: the overlay there, the character's page on phones): a mouse or a
 * trackpad, whatever the window's width. By width (over 820px) a desktop window narrowed by
 * docked developer tools or a high zoom counted as a phone, and its names opened the page
 * (the user took it for the overlay gone, 2026-12-01).
 */
const DESKTOP = '(hover: hover) and (pointer: fine)';

/** Opens the overlay from a link's click on desktop; otherwise the link goes on as usual */
function useOverlayClick(who: CharacterRef, mode: OverlayMode) {
  const open = useContext(OverlayContext);
  return (e: MouseEvent<HTMLAnchorElement>) => {
    if (!open || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!window.matchMedia(DESKTOP).matches) return;
    e.preventDefault();
    open(who, mode);
  };
}

/**
 * A name given as text rolls on hover (RollText, the site's link style), without a
 * "-<id>" suffix (`shownName`); anything else as given
 */
function rolled(children: ReactNode): ReactNode {
  return typeof children === 'string' || typeof children === 'number' ? (
    <RollText>{shownName(String(children))}</RollText>
  ) : (
    children
  );
}

type LinkProps = CharacterRef & {
  children: ReactNode;
  className?: string;
  title?: string;
  'data-class-color'?: string;
  'data-guild-faction'?: string;
};

/**
 * A link to a PvP character: on desktop it opens the overlay; on a phone, or with a modifier
 * key (a new tab), it is the page's link as usual
 */
export function PvpCharacterLink({ region, realm, name, children, ...rest }: LinkProps) {
  const site = useSite();
  const params = useMemo(() => ({ ...site, region, realm, name }), [site, region, realm, name]);
  const onClick = useOverlayClick({ region, realm, name }, 'pvp');
  return (
    <Link
      to="/$game/$locale/pvp/character/$region/$realm/$name"
      params={params}
      onClick={onClick}
      {...rest}
    >
      {rolled(children)}
    </Link>
  );
}

/** A link to a PvE character: the overlay's PvE side on desktop, the PvE page otherwise */
export function PveCharacterLink({ region, realm, name, children, ...rest }: LinkProps) {
  const site = useSite();
  const params = useMemo(() => ({ ...site, region, realm, name }), [site, region, realm, name]);
  const onClick = useOverlayClick({ region, realm, name }, 'pve');
  return (
    <Link
      to="/$game/$locale/pve/character/$region/$realm/$name"
      params={params}
      onClick={onClick}
      {...rest}
    >
      {rolled(children)}
    </Link>
  );
}

/**
 * A link to a guild, as a character's (the user, 2026-12-04): the overlay on desktop, the
 * guild's page on a phone or with a modifier key
 */
export function GuildLink({ region, realm, name, children, ...rest }: LinkProps) {
  const site = useSite();
  const params = useMemo(() => ({ ...site, region, realm, name }), [site, region, realm, name]);
  const onClick = useOverlayClick({ region, realm, name }, 'guild');
  return (
    <Link
      to="/$game/$locale/pve/guild/$region/$realm/$name"
      params={params}
      onClick={onClick}
      {...rest}
    >
      {rolled(children)}
    </Link>
  );
}
