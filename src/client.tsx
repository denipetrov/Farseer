/**
 * The browser's entry: hydrates the page the server rendered (Start's default entry, plus
 * analytics and ads, which only the browser runs).
 *
 * The page's language text is loaded first: the server rendered in it, and a first render in
 * English (the bundled fallback) would not match.
 */
import { StrictMode, startTransition } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { StartClient } from '@tanstack/react-start/client';
import { resolveLocaleSlug } from './i18n/locales';
import { loadMessages } from './i18n/messages';
import { startGoogle } from './lib/google/google';

// Analytics and ads (production config only), with consent defaults before either loads
startGoogle();

// Every page is `/<game>/<language>/…`
const slug = resolveLocaleSlug(window.location.pathname.split('/')[2]);
await (slug ? loadMessages(slug) : Promise.resolve()).catch(() => undefined);

startTransition(() => {
  hydrateRoot(
    document,
    <StrictMode>
      <StartClient />
    </StrictMode>,
  );
});
