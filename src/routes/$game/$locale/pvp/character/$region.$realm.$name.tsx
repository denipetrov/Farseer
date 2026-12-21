import { createFileRoute } from '@tanstack/react-router';
import { pvpCharacterQuery } from '@/api/pvp';
import { lookupMissing } from '@/lib/site/missingPage';
import { useEffect } from 'react';
import { Page } from '@/components/pages/Page/Page';
import { PvpCharacterView } from '@/components/pvp/character/PvpCharacterView/PvpCharacterView';
import { usePreferences } from '@/preferences/PreferencesProvider';
import { pvpCharacterHead } from '@/lib/site/routeHeads';

/**
 * A PvP character: `/<lang>/pvp/character/<region>/<realm slug>/<name>` (PvpCharacterView;
 * on desktop a name on the boards opens the same view over the page instead). Opening one
 * makes it the menu Character link's target (preference `lastPvpCharacter`).
 */
export const Route = createFileRoute('/$game/$locale/pvp/character/$region/$realm/$name')({
  loader: ({ context, params }) =>
    lookupMissing(
      context.queryClient,
      pvpCharacterQuery(params.region, params.realm, params.name, context.locale.code),
    ),
  head: (ctx) => pvpCharacterHead(ctx, ctx.loaderData?.missing),
  component: CharacterPage,
});

function CharacterPage() {
  const { region, realm, name } = Route.useParams();
  const { setPreference } = usePreferences();

  useEffect(() => {
    setPreference('lastPvpCharacter', { region, realm, name });
  }, [region, realm, name, setPreference]);

  return (
    <Page>
      <PvpCharacterView
        key={`${region}/${realm}/${name}`}
        region={region}
        realm={realm}
        name={name}
      />
    </Page>
  );
}
