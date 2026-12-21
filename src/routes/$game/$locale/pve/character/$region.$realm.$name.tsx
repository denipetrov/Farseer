import { createFileRoute } from '@tanstack/react-router';
import { pveCharacterQuery } from '@/api/pve';
import { lookupMissing } from '@/lib/site/missingPage';
import { useEffect } from 'react';
import { Page } from '@/components/pages/Page/Page';
import { PveCharacterView } from '@/components/pve/character/PveCharacterView/PveCharacterView';
import { usePreferences } from '@/preferences/PreferencesProvider';
import { pveCharacterHead } from '@/lib/site/routeHeads';

/**
 * A PvE character: `/<lang>/pve/character/<region>/<realm slug>/<name>` (PveCharacterView;
 * on desktop a name on the boards opens the same view over the page instead). Opening one
 * makes it the menu Character link's target (preference `lastPveCharacter`).
 */
export const Route = createFileRoute('/$game/$locale/pve/character/$region/$realm/$name')({
  loader: ({ context, params }) =>
    lookupMissing(context.queryClient, pveCharacterQuery(params.region, params.realm, params.name)),
  head: (ctx) => pveCharacterHead(ctx, ctx.loaderData?.missing),
  component: CharacterPage,
});

function CharacterPage() {
  const { region, realm, name } = Route.useParams();
  const { setPreference } = usePreferences();

  useEffect(() => {
    setPreference('lastPveCharacter', { region, realm, name });
  }, [region, realm, name, setPreference]);

  return (
    <Page>
      <PveCharacterView
        key={`${region}/${realm}/${name}`}
        region={region}
        realm={realm}
        name={name}
      />
    </Page>
  );
}
