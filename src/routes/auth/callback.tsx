import { createFileRoute } from '@tanstack/react-router';
import { LoginCallback } from '@/components/account/LoginCallback/LoginCallback';
import type { CallbackParams } from '@/api/auth/login';
import { loadMessages } from '@/i18n/messages';
import { preferredLocale } from '@/i18n/preferredLocale';
import { pageHead } from '@/lib/site/seo';
import { visitor } from '@/preferences/visitor';

const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);

/**
 * Where Soulseeker sends the user back after Battle.net (SKILLS.md, auth rule 8). Outside
 * `/<game>/<lang>/`: the address is registered with Soulseeker exactly.
 */
export const Route = createFileRoute('/auth/callback')({
  validateSearch: (search: Record<string, unknown>): CallbackParams => ({
    code: text(search.code),
    state: text(search.state),
    error: text(search.error),
    error_description: text(search.error_description),
  }),
  // No language in the address: the remembered one's text, as the `/` redirect picks it
  loader: async () => {
    const locale = preferredLocale(await visitor());
    await loadMessages(locale);
    return { locale };
  },
  head: ({ match, loaderData }) =>
    pageHead({ match, params: { locale: loaderData?.locale } }, 'login', { noindex: true }),
  component: function Callback() {
    return <LoginCallback params={Route.useSearch()} />;
  },
});
