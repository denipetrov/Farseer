import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { myCharactersQuery, useAccount, type MyCharacter } from '@/api/account';
import {
  LFG_DIFFICULTIES,
  LFG_LIMITS,
  LFG_ROLES,
  LISTING_BRACKETS,
  LISTING_LANGUAGES,
  useLfgActions,
  WEEKDAYS,
  type LfgRole,
  type ListingType,
  type WantedSpec,
} from '@/api/lfg';
import { mplusSeasonsQuery, raidsQuery, type PveRegion } from '@/api/pve';
import { useI18n } from '@/i18n/useI18n';
import type { MessageKey } from '@/i18n/messages';
import {
  buildListing,
  emptyDraft,
  localDate,
  MODE_TYPES,
  ownCharacterKey,
  type DraftIssue,
  type LfgMode,
  type ListingDraft,
} from '@/lib/lfg/lfg';
import { liveSeason } from '@/lib/pve/mythic-plus/mplusBoard';
import { currentExpansionRaids } from '@/lib/pve/raids/raids';
import { useSite } from '@/lib/site/site';
import { classesAz, specsAz } from '@/lib/wow/gameOrder';
import { LoginButton } from '@/components/account/LoginButton/LoginButton';
import { ClassIcon } from '@/components/icons/ClassIcon/ClassIcon';
import { RoleIcon } from '@/components/icons/RoleIcon/RoleIcon';
import { SpecIcon } from '@/components/icons/SpecIcon/SpecIcon';
import { Muted, Page, PageTitle, Panel } from '@/components/pages/Page/Page';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { tabBar } from '@/components/ui/TabBar/tabBar';
import { LfgButton } from '@/components/lfg/LfgButton/LfgButton';
import { lfgButtonClass } from '@/components/lfg/LfgButton/lfgButtonClass';
import { LfgField } from '@/components/lfg/LfgField/LfgField';
import { DungeonPicker } from '@/components/lfg/DungeonPicker/DungeonPicker';
import { IconFilter } from '@/components/widgets/IconFilter/IconFilter';
import { raidTree } from '@/components/widgets/IconFilter/filterTrees';
import { DifficultyIcon } from '@/components/pve/raids/raidParts/raidParts';
import { timeZoneChoices } from '@/lib/lfg/timeZones';
import { DateInput } from '@/components/lfg/DateInput/DateInput';
import { TimeInput } from '@/components/lfg/TimeInput/TimeInput';
import { CharacterPicker } from '@/components/lfg/CharacterPicker/CharacterPicker';
import { lfgErrorKey, typeKey } from '@/lib/lfg/lfgText';
import styles from './ListingFormPage.module.css';

/**
 * Post a listing (the user, 2026-12-17): as one of the account's characters (its region is the
 * listing's), the type's own choices, when (windows of up to a day, or a guild's weekly
 * schedule), who is wanted, and a message. Checked here by Soulseeker's rules first
 * (`buildListing`), each problem under its field; Soulseeker's own refusal under the button.
 */
export function ListingFormPage({ mode, type: initial }: { mode: LfgMode; type?: ListingType }) {
  const { t } = useI18n();
  const { enabled, loggedIn } = useAccount();
  const mine = useQuery({ ...myCharactersQuery, enabled: loggedIn });

  let body;
  if (!enabled || !loggedIn)
    body = (
      <>
        <Muted>{t('lfg.loginToPostText')}</Muted>
        {enabled && (
          <div>
            <LoginButton />
          </div>
        )}
      </>
    );
  else if (mine.isPending) body = <LoadingDots />;
  else if (mine.isError) body = <Muted>{t('account.loadFailed')}</Muted>;
  else if (!mine.data.characters.length) body = <Muted>{t('account.noCharacters')}</Muted>;
  else
    body = (
      <ListingForm
        mode={mode}
        initial={initial && MODE_TYPES[mode].includes(initial) ? initial : MODE_TYPES[mode][0]!}
        characters={mine.data.characters}
      />
    );

  return (
    <Page className={styles.page}>
      <header className={styles.head}>
        <PageTitle className={styles.title}>
          <NavGlyph icon="nav/lfg" size="lg" />
          <span>{t('lfg.create')}</span>
        </PageTitle>
      </header>
      {body}
    </Page>
  );
}

function ListingForm({
  mode,
  initial,
  characters,
}: {
  mode: LfgMode;
  initial: ListingType;
  characters: MyCharacter[];
}) {
  const { t } = useI18n();
  const site = useSite();
  const navigate = useNavigate();
  const { create } = useLfgActions();
  const first = characters[0]!;
  const [draft, setDraft] = useState<ListingDraft>(() => ({
    ...emptyDraft(initial),
    character: ownCharacterKey(first),
    guildRealmSlug: first.realm,
  }));
  const [issues, setIssues] = useState<DraftIssue[]>([]);
  const set = (next: Partial<ListingDraft>) => setDraft((d) => ({ ...d, ...next }));
  const problem = (field: DraftIssue['field']) => {
    const i = issues.find((x) => x.field === field);
    return i ? t(i.key as MessageKey) : null;
  };

  const character = characters.find((c) => ownCharacterKey(c) === draft.character);
  const region = (character?.region ?? 'us') as PveRegion;
  const seasons = useQuery({ ...mplusSeasonsQuery(), enabled: draft.type === 'mplus' });
  // ~400 zones, an Intl formatter each: worked out once, not on every keystroke
  const zones = useMemo(
    () => (draft.type === 'guild' ? timeZoneChoices(draft.timeZone) : []),
    [draft.type, draft.timeZone],
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const built = buildListing(draft);
    setIssues(built.issues);
    if (!built.body) return;
    create.mutate(built.body, {
      onSuccess: (listing) =>
        void navigate({
          to: mode === 'pvp' ? '/$game/$locale/pvp/lfg/$id' : '/$game/$locale/pve/lfg/$id',
          params: { ...site, id: listing.id },
        }),
    });
  };

  const typeFields = (() => {
    switch (draft.type) {
      case 'pvp':
        return (
          <>
            <LfgField label={t('lfg.bracket')}>
              <select
                value={draft.bracket}
                onChange={(e) => set({ bracket: e.target.value as ListingDraft['bracket'] })}
              >
                {LISTING_BRACKETS.map((b) => (
                  <option key={b} value={b}>
                    {t(`bracket.${b}`)}
                  </option>
                ))}
              </select>
            </LfgField>
            <LfgField label={t('lfg.form.minRating')} error={problem('minRating')}>
              <input
                type="number"
                inputMode="numeric"
                min={LFG_LIMITS.rating.min}
                max={LFG_LIMITS.rating.max}
                step={25}
                value={draft.minRating}
                placeholder={t('lfg.form.optional')}
                onChange={(e) => set({ minRating: e.target.value })}
              />
            </LfgField>
          </>
        );
      case 'mplus': {
        const season = liveSeason(seasons.data?.seasons, region);
        return (
          <>
            <LfgField
              label={t('lfg.dungeons')}
              hint={t('lfg.form.dungeonsHint')}
              error={problem('dungeons')}
              group
              className={styles.wide}
            >
              <DungeonPicker
                dungeons={season?.dungeons ?? []}
                value={draft.dungeons}
                onChange={(dungeons) => set({ dungeons })}
              />
            </LfgField>
            <LfgField label={t('lfg.form.minKey')} error={problem('minKeyLevel')}>
              <input
                type="number"
                inputMode="numeric"
                min={LFG_LIMITS.keyLevel.min}
                max={LFG_LIMITS.keyLevel.max}
                value={draft.minKeyLevel}
                placeholder={t('lfg.form.optional')}
                onChange={(e) => set({ minKeyLevel: e.target.value })}
              />
            </LfgField>
          </>
        );
      }
      case 'raid':
        return (
          <>
            <LfgField
              label={t('filter.raid')}
              error={problem('raid')}
              group
              className={styles.wide}
            >
              <RaidChoice raid={draft.raid} onChange={(raid) => set({ raid })} />
            </LfgField>
            <LfgField label={t('difficulty.label')} group className={styles.wide}>
              <IconFilter
                options={LFG_DIFFICULTIES.map((d) => ({
                  id: d,
                  label: t(`difficulty.${d}`),
                  caption: true,
                  icon: <DifficultyIcon difficulty={d} />,
                }))}
                value={[draft.difficulty]}
                // Always one: picking the picked one again keeps it
                onChange={([d]) => d && set({ difficulty: d as ListingDraft['difficulty'] })}
                levels={[t('difficulty.label')]}
                label={t('difficulty.label')}
                clearable={false}
              />
            </LfgField>
            <LfgField
              label={t('lfg.form.groupSize')}
              hint={t('lfg.form.groupSizeHint')}
              error={problem('groupSize')}
            >
              <input
                type="number"
                inputMode="numeric"
                min={LFG_LIMITS.raidSize.min}
                max={
                  draft.difficulty === 'mythic'
                    ? LFG_LIMITS.raidSize.mythicMax
                    : LFG_LIMITS.raidSize.max
                }
                value={draft.groupSize}
                onChange={(e) => set({ groupSize: e.target.value })}
              />
            </LfgField>
          </>
        );
      case 'guild':
        return (
          <>
            <LfgField label={t('lfg.form.guildName')} error={problem('guildName')}>
              <input
                value={draft.guildName}
                maxLength={24}
                onChange={(e) => set({ guildName: e.target.value })}
              />
            </LfgField>
            <LfgField
              label={t('lfg.form.guildRealm')}
              hint={t('lfg.form.guildHint')}
              error={problem('guildRealmSlug')}
            >
              <select
                value={draft.guildRealmSlug}
                onChange={(e) => set({ guildRealmSlug: e.target.value })}
              >
                {[
                  ...new Map(
                    characters
                      .filter((c) => c.region === character?.region)
                      .map((c) => [c.realm, c.realmName]),
                  ),
                ].map(([slug, realmName]) => (
                  <option key={slug} value={slug}>
                    {realmName}
                  </option>
                ))}
              </select>
            </LfgField>
          </>
        );
    }
  })();

  const when =
    draft.type === 'guild' ? (
      <>
        <LfgField label={t('lfg.form.days')} error={problem('days')} group className={styles.wide}>
          {WEEKDAYS.map((day) => (
            <label key={day}>
              <input
                type="checkbox"
                checked={draft.days.includes(day)}
                onChange={(e) =>
                  set({
                    days: e.target.checked
                      ? [...draft.days, day]
                      : draft.days.filter((d) => d !== day),
                  })
                }
              />
              {t(`lfg.day.${day}` as MessageKey)}
            </label>
          ))}
        </LfgField>
        <LfgField label={t('lfg.form.from')}>
          <TimeInput value={draft.hoursStart} onChange={(hoursStart) => set({ hoursStart })} />
        </LfgField>
        <LfgField label={t('lfg.form.to')} error={problem('hoursEnd')}>
          <TimeInput value={draft.hoursEnd} onChange={(hoursEnd) => set({ hoursEnd })} />
        </LfgField>
        <LfgField label={t('lfg.form.timeZone')}>
          <select value={draft.timeZone} onChange={(e) => set({ timeZone: e.target.value })}>
            {zones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.label}
              </option>
            ))}
          </select>
        </LfgField>
        <LfgField label={t('lfg.form.endsOn')} error={problem('endsOn')}>
          <DateInput
            value={draft.endsOn}
            min={localDate(new Date())}
            onChange={(endsOn) => set({ endsOn })}
          />
        </LfgField>
      </>
    ) : (
      <div className={styles.wide}>
        <ol className={styles.slots}>
          {draft.slots.map((slot, i) => {
            const update = (next: Partial<typeof slot>) =>
              set({ slots: draft.slots.map((s, j) => (j === i ? { ...s, ...next } : s)) });
            return (
              <li key={i} className={styles.slot}>
                <LfgField label={t('lfg.form.date')} error={problem(`slots.${i}`)}>
                  <DateInput
                    value={slot.date}
                    min={localDate(new Date())}
                    onChange={(date) => update({ date })}
                  />
                </LfgField>
                <LfgField label={t('lfg.form.from')}>
                  <TimeInput value={slot.start} onChange={(start) => update({ start })} />
                </LfgField>
                <LfgField label={t('lfg.form.to')}>
                  <TimeInput value={slot.end} onChange={(end) => update({ end })} />
                </LfgField>
                {draft.slots.length > 1 && (
                  <LfgButton
                    tone="plain"
                    className={styles.slotRemove}
                    aria-label={t('lfg.form.removeSlot')}
                    onClick={() => set({ slots: draft.slots.filter((_, j) => j !== i) })}
                  >
                    ×
                  </LfgButton>
                )}
              </li>
            );
          })}
        </ol>
        {problem('slots') && (
          <p className={styles.error} role="alert">
            {problem('slots')}
          </p>
        )}
        {draft.slots.length < LFG_LIMITS.maxSlots && (
          <LfgButton
            tone="plain"
            onClick={() => {
              // The next window: the day after the last one, same hours
              const last = draft.slots.at(-1);
              const next = new Date(last ? `${last.date}T12:00` : Date.now());
              if (last) next.setDate(next.getDate() + 1);
              set({
                slots: [
                  ...draft.slots,
                  {
                    date: localDate(next),
                    start: last?.start ?? '19:00',
                    end: last?.end ?? '23:00',
                  },
                ],
              });
            }}
          >
            {t('lfg.form.addSlot')}
          </LfgButton>
        )}
        <Muted className={styles.hintLine}>{t('lfg.form.slotsHint')}</Muted>
      </div>
    );

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      {MODE_TYPES[mode].length > 1 && (
        <div className={tabBar.bar} role="group" aria-label={t('lfg.types')}>
          <div className={tabBar.group}>
            {MODE_TYPES[mode].map((ty) => (
              <button
                key={ty}
                type="button"
                className={tabBar.tab}
                aria-pressed={ty === draft.type}
                onClick={() => {
                  set({ type: ty });
                  setIssues([]);
                }}
              >
                {t(typeKey(ty))}
              </button>
            ))}
          </div>
        </div>
      )}

      <Section title={t('lfg.form.who')}>
        <LfgField
          label={t('lfg.form.character')}
          error={problem('character')}
          group
          className={styles.wide}
        >
          <CharacterPicker
            characters={characters}
            value={draft.character}
            onChange={(c) => set({ character: ownCharacterKey(c), guildRealmSlug: c.realm })}
          />
        </LfgField>
        <LfgField label={t('lfg.form.language')}>
          <select
            value={draft.language}
            onChange={(e) => set({ language: e.target.value as ListingDraft['language'] })}
          >
            <option value="">{t('lfg.anyLanguage')}</option>
            {LISTING_LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {t(`lfg.language.${l}` as MessageKey)}
              </option>
            ))}
          </select>
        </LfgField>
        <LfgField label={t('lfg.form.faction')}>
          <select
            value={draft.faction}
            onChange={(e) => set({ faction: e.target.value as ListingDraft['faction'] })}
          >
            <option value="">{t('lfg.anyFaction')}</option>
            <option value="alliance">{t('faction.alliance')}</option>
            <option value="horde">{t('faction.horde')}</option>
          </select>
        </LfgField>
      </Section>

      <Section title={t(typeKey(draft.type))}>{typeFields}</Section>

      <Section title={t('lfg.col.when')}>{when}</Section>

      <Section title={t('lfg.col.wanted')}>
        <WantedPicker
          roles={draft.roles}
          specs={draft.specs}
          onRoles={(roles) => set({ roles })}
          onSpecs={(specs) => set({ specs })}
        />
      </Section>

      <Section title={t('lfg.form.about')}>
        <LfgField
          label={t('lfg.form.message')}
          hint={t('lfg.form.charsLeft', { count: LFG_LIMITS.messageMax - draft.message.length })}
          error={problem('message')}
          className={styles.wide}
        >
          <textarea
            rows={5}
            maxLength={LFG_LIMITS.messageMax}
            value={draft.message}
            onChange={(e) => set({ message: e.target.value })}
          />
        </LfgField>
        <LfgField
          label={t('lfg.discord')}
          hint={t('lfg.form.discordHint')}
          error={problem('discordUrl')}
          className={styles.wide}
        >
          <input
            type="url"
            value={draft.discordUrl}
            placeholder="https://discord.gg/…"
            onChange={(e) => set({ discordUrl: e.target.value })}
          />
        </LfgField>
      </Section>

      <div className={styles.submit}>
        {/* Icons only (the user's send and cancel, 2026-12-17); their names for screen readers
            and on hover */}
        <LfgButton
          type="submit"
          icon
          disabled={create.isPending}
          aria-label={t('lfg.form.post')}
          title={t('lfg.form.post')}
        >
          <NavGlyph icon="nav/send" />
        </LfgButton>
        {/* Back to the browse page, on the type being posted; nothing is kept */}
        <Link
          className={lfgButtonClass('plain', undefined, true)}
          aria-label={t('lfg.form.cancel')}
          title={t('lfg.form.cancel')}
          to={mode === 'pvp' ? '/$game/$locale/pvp/lfg' : '/$game/$locale/pve/lfg'}
          params={site}
          search={mode === 'pve' && draft.type !== MODE_TYPES.pve[0] ? { type: draft.type } : {}}
        >
          <NavGlyph icon="nav/cancel" />
        </Link>
        {issues.length > 0 && (
          <p className={styles.error} role="alert">
            {t('lfg.form.fixProblems')}
          </p>
        )}
        {create.isError && (
          <p className={styles.error} role="alert">
            {t(lfgErrorKey(create.error))}
            {create.error instanceof Error && create.error.message && ` (${create.error.message})`}
          </p>
        )}
      </div>
    </form>
  );
}

/**
 * The raid as the raid pages' filter (the user, 2026-12-17): the current expansion's logo,
 * open, and its raids with their names under it. The expansion stays open; picking the picked
 * raid again unpicks it.
 */
function RaidChoice({ raid, onChange }: { raid: string; onChange: (raid: string) => void }) {
  const { t, names, expansionName } = useI18n();
  const catalogue = useQuery(raidsQuery()).data?.raids;
  const current = useMemo(() => currentExpansionRaids(catalogue ?? []), [catalogue]);
  const tree = useMemo(
    () => raidTree(current, names, expansionName),
    [current, names, expansionName],
  );
  const expansion = tree[0]?.id;
  if (!expansion) return <LoadingDots />;
  return (
    <IconFilter
      options={tree}
      value={raid ? [expansion, raid] : [expansion]}
      onChange={([, picked]) => onChange(picked ?? '')}
      levels={[t('filter.expansion'), t('filter.raid')]}
      label={t('filter.raids')}
      clearable={false}
    />
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Panel className={styles.section}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      <div className={styles.fields}>{children}</div>
    </Panel>
  );
}

/**
 * Who is wanted: roles, then classes; a class picked shows its specs, none of them picked
 * meaning any spec of it. Nothing picked: anyone.
 */
function WantedPicker({
  roles,
  specs,
  onRoles,
  onSpecs,
}: {
  roles: LfgRole[];
  specs: WantedSpec[];
  onRoles: (roles: LfgRole[]) => void;
  onSpecs: (specs: WantedSpec[]) => void;
}) {
  const { t, name } = useI18n();
  const classes = classesAz();
  const picked = new Set(specs.map((s) => s.class));

  const toggleClass = (cls: string) =>
    onSpecs(
      picked.has(cls)
        ? specs.filter((s) => s.class !== cls)
        : [...specs, { class: cls, spec: null }],
    );

  const toggleSpec = (cls: string, spec: string) => {
    const mine = specs.filter((s) => s.class === cls && s.spec);
    const others = specs.filter((s) => s.class !== cls);
    const has = mine.some((s) => s.spec === spec);
    const next = has ? mine.filter((s) => s.spec !== spec) : [...mine, { class: cls, spec }];
    // No spec left: the class with any spec
    onSpecs([...others, ...(next.length ? next : [{ class: cls, spec: null }])]);
  };

  return (
    <div className={styles.wanted}>
      <div className={styles.toggleRow} role="group" aria-label={t('filter.role')}>
        {LFG_ROLES.map((role) => (
          <button
            key={role}
            type="button"
            className={styles.toggle}
            aria-pressed={roles.includes(role)}
            title={t(`role.${role}`)}
            onClick={() =>
              onRoles(roles.includes(role) ? roles.filter((r) => r !== role) : [...roles, role])
            }
          >
            <RoleIcon role={role} size="sm" />
            <span>{t(`role.${role}`)}</span>
          </button>
        ))}
      </div>
      <div className={styles.toggleRow} role="group" aria-label={t('filter.class')}>
        {classes.map((c) => (
          <button
            key={c.slug}
            type="button"
            className={styles.toggle}
            aria-pressed={picked.has(c.slug)}
            title={name('classes', c.id, c.name)}
            onClick={() => toggleClass(c.slug)}
          >
            <ClassIcon cls={c.slug} size="sm" />
          </button>
        ))}
      </div>
      {classes
        .filter((c) => picked.has(c.slug))
        .map((c) => (
          <div
            key={c.slug}
            className={styles.toggleRow}
            role="group"
            aria-label={name('classes', c.id, c.name)}
          >
            {specsAz(c.slug).map((sp) => (
              <button
                key={sp.slug}
                type="button"
                className={styles.toggle}
                aria-pressed={specs.some((s) => s.class === c.slug && s.spec === sp.slug)}
                title={name('specs', sp.id, sp.name)}
                onClick={() => toggleSpec(c.slug, sp.slug)}
              >
                <SpecIcon spec={sp.id} size="sm" />
              </button>
            ))}
            <span className={styles.anySpec}>
              {specs.some((s) => s.class === c.slug && s.spec) ? null : t('lfg.form.anySpec')}
            </span>
          </div>
        ))}
      <Muted className={styles.hintLine}>{t('lfg.form.wantedHint')}</Muted>
    </div>
  );
}
