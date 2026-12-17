import { createFileRoute } from '@tanstack/react-router';
import { MyGroupsPage } from '@/components/lfg/MyGroupsPage/MyGroupsPage';

/** My groups: the LFG listings the account posted and the ones it asked to join */
export const Route = createFileRoute('/$game/$locale/account/groups')({
  component: MyGroupsPage,
});
