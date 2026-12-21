import { createFileRoute } from '@tanstack/react-router';
import { MyGroupsPage } from '@/components/lfg/MyGroupsPage/MyGroupsPage';
import { pageHead } from '@/lib/site/seo';

/** My groups: the LFG listings the account posted and the ones it asked to join */
export const Route = createFileRoute('/$game/$locale/account/groups')({
  head: (ctx) => pageHead(ctx, 'myGroups', { noindex: true }),
  component: MyGroupsPage,
});
