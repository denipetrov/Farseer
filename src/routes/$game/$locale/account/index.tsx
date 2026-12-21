import { createFileRoute } from '@tanstack/react-router';
import { MyCharactersPage } from '@/components/account/MyCharactersPage/MyCharactersPage';
import { pageHead } from '@/lib/site/seo';

/** The logged-in user's WoW characters (Battle.net login, SKILLS.md auth rule 8) */
export const Route = createFileRoute('/$game/$locale/account/')({
  head: (ctx) => pageHead(ctx, 'account', { noindex: true }),
  component: MyCharactersPage,
});
