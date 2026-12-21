import { createFileRoute, redirect } from '@tanstack/react-router';
import { visitor } from '@/preferences/visitor';

/** `/retail/de` has no page of its own: it opens the home of the mode last chosen (PvP by default). */
export const Route = createFileRoute('/$game/$locale/')({
  beforeLoad: async ({ params }) => {
    const { preferences } = await visitor();
    throw redirect({
      href: `/${params.game}/${params.locale}/${preferences.gameMode}`,
      replace: true,
    });
  },
});
