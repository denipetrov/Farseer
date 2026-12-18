import { loadQuery } from '@/api/useQuery';
import { createFileRoute, redirect } from '@tanstack/react-router';
import { raidBoardQuery } from '@/api/pve';
import { Muted, Page, Panel } from '@/components/pages/Page/Page';
import { useI18n } from '@/i18n/useI18n';
import { visitor } from '@/preferences/visitor';

/**
 * The menu's Guild link: `/<lang>/pve/guild` has no page of its own.
 *
 * It opens the last guild this visitor viewed (preference `lastPveGuild`). With none, it
 * opens the World #1 of the current raid on Mythic (`/pve/raid?raidSlug=current`).
 */
export const Route = createFileRoute('/$game/$locale/pve/guild/')({
  beforeLoad: async ({ params }) => {
    const last = (await visitor()).preferences.lastPveGuild;
    if (last) {
      throw redirect({
        to: '/$game/$locale/pve/guild/$region/$realm/$name',
        params: { game: params.game, locale: params.locale, ...last },
        replace: true,
      });
    }
  },
  loader: async ({ context, params }) => {
    const board = await loadQuery(context.queryClient, raidBoardQuery({ raidSlug: 'current' }));
    // A guild Soulseeker has not stored has only its id: take the first one with an address
    const top = board.guilds.map((g) => g.guild).find((g) => g.name && g.realmSlug && g.region);
    if (!top?.name || !top.realmSlug || !top.region) throw new Error('The raid board is empty');
    throw redirect({
      to: '/$game/$locale/pve/guild/$region/$realm/$name',
      params: {
        game: params.game,
        locale: params.locale,
        region: top.region,
        realm: top.realmSlug,
        name: top.name,
      },
      replace: true,
    });
  },
  pendingComponent: Finding,
  errorComponent: Unavailable,
});

function Finding() {
  const { t } = useI18n();
  return (
    <Page>
      <Muted role="status">{t('guild.finding')}</Muted>
    </Page>
  );
}

function Unavailable() {
  const { t } = useI18n();
  return (
    <Page>
      <Panel>
        <Muted>{t('guild.unavailable')}</Muted>
      </Panel>
    </Page>
  );
}
