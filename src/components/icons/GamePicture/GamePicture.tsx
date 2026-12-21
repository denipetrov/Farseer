import { useState } from 'react';
import { iconUrl } from '@/lib/assets/assets';

const UNKNOWN = iconUrl('info/unknown');

/**
 * A picture named by the data (a talent's icon on Blizzard's host), decorative and unstyled:
 * its parent sizes it. One that fails becomes `info/unknown.webp` (audit B2, 2026-12-19: some
 * icon names have no file anywhere). It may have failed before hydration, when no handler was
 * there yet, so it is checked on mount too.
 */
export function GamePicture({ src }: { src: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <img
      key={src}
      ref={(img) => {
        if (img?.complete && img.naturalWidth === 0 && img.currentSrc) setFailed(src);
      }}
      src={failed === src ? UNKNOWN : src}
      alt=""
      loading="lazy"
      draggable={false}
      onError={() => setFailed(src)}
    />
  );
}
