import { createFileRoute } from '@tanstack/react-router';
import { pveGuildQuery } from '@/api/pveGuild';
import { lookupMissing } from '@/lib/site/missingPage';
import { useEffect } from 'react';
import { Page } from '@/components/pages/Page/Page';
import { GuildView } from '@/components/pve/guild/GuildView/GuildView';
import { usePreferences } from '@/preferences/PreferencesProvider';
import { pveGuildHead } from '@/lib/site/routeHeads';

/**
 * A guild: `/<lang>/pve/guild/<region>/<realm slug>/<name>` (GuildView: its header, Raid
 * Progression and Roster). Opening one makes it the menu Guild link's target (preference
 * `lastPveGuild`).
 */
export const Route = createFileRoute('/$game/$locale/pve/guild/$region/$realm/$name')({
  loader: ({ context, params }) =>
    lookupMissing(
      context.queryClient,
      pveGuildQuery({ region: params.region, realm: params.realm, name: params.name }),
    ),
  head: (ctx) => pveGuildHead(ctx, ctx.loaderData?.missing),
  component: GuildPage,
});

function GuildPage() {
  const { region, realm, name } = Route.useParams();
  const { setPreference } = usePreferences();

  useEffect(() => {
    setPreference('lastPveGuild', { region, realm, name });
  }, [region, realm, name, setPreference]);

  return (
    <Page>
      <GuildView key={`${region}/${realm}/${name}`} region={region} realm={realm} name={name} />
    </Page>
  );
}
