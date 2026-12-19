import { Muted, Page, Panel } from '@/components/pages/Page/Page';
import type { MessageKey } from '@/i18n/messages';
import { useI18n } from '@/i18n/useI18n';

/**
 * The two states of an address with no page of its own, which sends the visitor on to another
 * (the menu's Character and Guild links): while it looks for where to, and when it can't.
 */
export function FindingPage({ message, bracket }: { message: MessageKey; bracket?: MessageKey }) {
  const { t } = useI18n();
  return (
    <Page>
      <Muted role="status">{t(message, bracket && { bracket: t(bracket) })}</Muted>
    </Page>
  );
}

export function UnavailablePage({ message }: { message: MessageKey }) {
  const { t } = useI18n();
  return (
    <Page>
      <Panel>
        <Muted>{t(message)}</Muted>
      </Panel>
    </Page>
  );
}
