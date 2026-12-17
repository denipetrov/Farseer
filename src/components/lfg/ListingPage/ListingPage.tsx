import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { myCharactersQuery, useAccount } from '@/api/account';
import { ApiError } from '@/api/errors';
import { lfgListingQuery, LFG_LIMITS, useLfgActions, type ListingView } from '@/api/lfg';
import { useI18n } from '@/i18n/useI18n';
import type { MessageKey } from '@/i18n/messages';
import { regionLabel } from '@/i18n/labels';
import { modeOfType, ownCharacterKey, viewerStanding } from '@/lib/lfg/lfg';
import { relativeTime } from '@/lib/ui/relativeTime';
import { useSite } from '@/lib/site/site';
import { LoginButton } from '@/components/account/LoginButton/LoginButton';
import { Muted, Page, PageTitle, Panel } from '@/components/pages/Page/Page';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { NavGlyph } from '@/components/ui/NavGlyph/NavGlyph';
import { SectionTitle } from '@/components/ui/SectionTitle/SectionTitle';
import { LfgButton } from '@/components/lfg/LfgButton/LfgButton';
import { LfgField } from '@/components/lfg/LfgField/LfgField';
import { CharacterPicker } from '@/components/lfg/CharacterPicker/CharacterPicker';
import {
  ListingWhat,
  ListingWhen,
  SeatSlots,
  WantedList,
} from '@/components/lfg/lfgParts/lfgParts';
import { GroupTable } from '@/components/lfg/GroupTable/GroupTable';
import { lfgErrorKey, typeKey } from '@/lib/lfg/lfgText';
import { deviceDateTime } from '@/lib/lfg/deviceFormat';
import styles from './ListingPage.module.css';

/**
 * A listing's page (the user, 2026-12-17): what it's for on one line, when, who it wants, the
 * seats, the message as plain text; the poster and the approved players as a table
 * (`GroupTable`). To the poster: the listing's removal (an icon beside the title), the
 * requests waiting, each to approve or reject, and a remove button for each approved player. To others: ask to join as one of their characters (with a note), and
 * then where the request stands (withdraw it, leave the group, or the rejection).
 */
export function ListingPage({ id }: { id: string }) {
  const { t, locale } = useI18n();
  const query = useQuery(lfgListingQuery(id));

  if (query.isPending)
    return (
      <Page>
        <LoadingDots />
      </Page>
    );
  if (query.isError) {
    const gone = query.error instanceof ApiError && query.error.status === 404;
    return (
      <Page>
        <PageTitle>{t('lfg.title')}</PageTitle>
        <Muted role="alert">{t(gone ? 'lfg.error.gone' : 'widget.unavailable')}</Muted>
      </Page>
    );
  }

  const l = query.data;
  return (
    <Page className={styles.page}>
      <header className={styles.head}>
        <BackLink listing={l} />
        <div className={styles.titleRow}>
          <PageTitle className={styles.title}>
            <NavGlyph icon="nav/lfg" size="lg" />
            <span className={styles.titleText}>
              {t(typeKey(l.type))} · <ListingWhat listing={l} inline />
            </span>
          </PageTitle>
          {l.viewer.isOwner && <RemoveListing listing={l} />}
        </div>
        <Muted className={styles.meta}>
          {regionLabel(t, l.region)}
          {l.language && ` · ${t(`lfg.language.${l.language}` as MessageKey)}`}
          {l.faction && ` · ${t(`faction.${l.faction}`)}`}
          {' · '}
          {t('lfg.postedAgo', { when: relativeTime(l.createdAt, locale.htmlLang) })}
          {' · '}
          {t('lfg.endsAt', { when: deviceDateTime(l.expiresAt, locale.htmlLang) })}
        </Muted>
      </header>

      <div className={styles.layout}>
        <Panel className={styles.details}>
          <dl className={styles.facts}>
            <div>
              <dt>{t('lfg.col.when')}</dt>
              <dd>
                <ListingWhen listing={l} all />
              </dd>
            </div>
            <div className={styles.centered}>
              <dt>{t('lfg.col.wanted')}</dt>
              <dd>
                <WantedList listing={l} />
              </dd>
            </div>
            <div className={styles.centered}>
              <dt>{t('lfg.col.seats')}</dt>
              <dd>
                <SeatSlots listing={l} />
                {l.pendingCount > 0 && (
                  <span className={styles.pending}>
                    {t('lfg.pendingCount', { count: l.pendingCount })}
                  </span>
                )}
              </dd>
            </div>
            {l.discordUrl && (
              <div>
                <dt>{t('lfg.discord')}</dt>
                <dd>
                  <a href={l.discordUrl} target="_blank" rel="noopener noreferrer nofollow">
                    {l.discordUrl.replace(/^https:\/\//, '')}
                  </a>
                </dd>
              </div>
            )}
          </dl>
          {l.message && (
            <div className={styles.messageBlock}>
              <h2 className={styles.label}>{t('lfg.message')}</h2>
              {/* The poster's own words: text only, line breaks kept */}
              <p className={styles.message}>{l.message}</p>
            </div>
          )}
        </Panel>

        <Standing listing={l} />
      </div>

      <section className={styles.section}>
        <SectionTitle icon="nav/lfg" as="h2">
          {t('lfg.group')}
        </SectionTitle>
        <GroupTable listing={l} kind="group" />
      </section>

      {l.pending && l.pending.length > 0 && (
        <section className={styles.section}>
          <SectionTitle icon="nav/pending" as="h2">
            {t('lfg.requests')}
          </SectionTitle>
          <GroupTable listing={l} kind="requests" />
        </section>
      )}
    </Page>
  );
}

function BackLink({ listing }: { listing: ListingView }) {
  const { t } = useI18n();
  const site = useSite();
  const mode = modeOfType(listing.type);
  return (
    <Link
      className={styles.back}
      to={mode === 'pvp' ? '/$game/$locale/pvp/lfg' : '/$game/$locale/pve/lfg'}
      params={site}
      search={mode === 'pve' && listing.type !== 'mplus' ? { type: listing.type } : {}}
    >
      ← {t('lfg.back')}
    </Link>
  );
}

/**
 * The poster's remove (the user, 2026-12-17: their delete-post icon beside the title, in
 * place of a side panel), after a confirm; then back to the browse page
 */
function RemoveListing({ listing: l }: { listing: ListingView }) {
  const { t } = useI18n();
  const { remove } = useLfgActions();
  const navigate = useNavigate();
  const site = useSite();
  return (
    <span className={styles.remove}>
      <LfgButton
        tone="danger"
        icon
        aria-label={t('lfg.removeListing')}
        title={t('lfg.removeListing')}
        disabled={remove.isPending}
        onClick={() => {
          if (!window.confirm(t('lfg.removeConfirm'))) return;
          remove.mutate(l.id, {
            onSuccess: () =>
              void navigate({
                to:
                  modeOfType(l.type) === 'pvp'
                    ? '/$game/$locale/pvp/lfg'
                    : '/$game/$locale/pve/lfg',
                params: site,
              }),
          });
        }}
      >
        <NavGlyph icon="nav/delete-post" />
      </LfgButton>
      {remove.isError && (
        <span className={styles.error} role="alert">
          {t(lfgErrorKey(remove.error))}
        </span>
      )}
    </span>
  );
}

/**
 * The viewer's side panel: a logged-in player asks to join, then sees the request's state
 * (withdraw, leave, rejected); a visitor is offered the login. None for the poster.
 */
function Standing({ listing: l }: { listing: ListingView }) {
  const { t } = useI18n();
  const { enabled, loggedIn } = useAccount();
  const { withdraw } = useLfgActions();
  const standing = viewerStanding(l);

  let body;
  if (standing === 'owner') {
    // The poster's remove is the icon beside the title (RemoveListing)
    body = null;
  } else if (standing === 'pending' || standing === 'approved') {
    body = (
      <>
        <p>{t(standing === 'pending' ? 'lfg.youAsked' : 'lfg.youAreIn')}</p>
        <LfgButton tone="plain" disabled={withdraw.isPending} onClick={() => withdraw.mutate(l.id)}>
          {t(standing === 'pending' ? 'lfg.withdraw' : 'lfg.leave')}
        </LfgButton>
        {withdraw.isError && (
          <p className={styles.error} role="alert">
            {t(lfgErrorKey(withdraw.error))}
          </p>
        )}
      </>
    );
  } else if (standing === 'rejected') {
    body = <p>{t('lfg.youWereRejected')}</p>;
  } else if (!enabled) {
    body = null;
  } else if (!loggedIn) {
    body = (
      <>
        <p>{t('lfg.loginToJoinText')}</p>
        <LoginButton label="lfg.loginToJoin" compact />
      </>
    );
  } else if (l.full) {
    body = <p>{t('lfg.fullText')}</p>;
  } else {
    body = <JoinForm listing={l} />;
  }

  return body && <Panel className={styles.standing}>{body}</Panel>;
}

/**
 * Ask to join: one of the account's characters in the listing's region (and faction), picked
 * from their cards (`CharacterPicker`), and a note
 */
function JoinForm({ listing: l }: { listing: ListingView }) {
  const { t } = useI18n();
  const { join } = useLfgActions();
  const mine = useQuery(myCharactersQuery);
  const [character, setCharacter] = useState('');
  const [note, setNote] = useState('');

  if (mine.isPending) return <LoadingDots />;
  const fits = (mine.data?.characters ?? []).filter(
    (c) => c.region === l.region && (!l.faction || c.faction === l.faction),
  );
  if (!fits.length) return <p>{t('lfg.noFittingCharacter')}</p>;

  const picked = character || ownCharacterKey(fits[0]!);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const c = fits.find((x) => ownCharacterKey(x) === picked);
    if (!c) return;
    join.mutate({
      id: l.id,
      body: {
        character: { region: l.region, realmSlug: c.realm, characterName: c.name },
        note: note.trim() || null,
      },
    });
  };

  return (
    <form className={styles.join} onSubmit={submit}>
      <p>{t('lfg.joinText')}</p>
      <LfgField label={t('lfg.form.character')} group>
        <CharacterPicker
          characters={fits}
          value={picked}
          onChange={(c) => setCharacter(ownCharacterKey(c))}
        />
      </LfgField>
      <LfgField
        label={t('lfg.note')}
        hint={t('lfg.form.charsLeft', { count: LFG_LIMITS.noteMax - note.length })}
      >
        <textarea
          value={note}
          maxLength={LFG_LIMITS.noteMax}
          rows={3}
          onChange={(e) => setNote(e.target.value)}
        />
      </LfgField>
      <LfgButton type="submit" disabled={join.isPending}>
        {t('lfg.askToJoin')}
      </LfgButton>
      {join.isError && (
        <p className={styles.error} role="alert">
          {t(lfgErrorKey(join.error))}
        </p>
      )}
    </form>
  );
}
