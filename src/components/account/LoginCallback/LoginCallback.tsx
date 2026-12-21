import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { completeLogin } from '@/api/account';
import { LoginError, type CallbackParams, type LoginFailure } from '@/api/auth/login';
import { useI18n } from '@/i18n/useI18n';
import type { MessageKey } from '@/i18n/messages';
import { Muted, Page, PageTitle } from '@/components/pages/Page/Page';
import { LoadingDots } from '@/components/ui/LoadingDots/LoadingDots';
import { LoginButton } from '@/components/account/LoginButton/LoginButton';
import styles from './LoginCallback.module.css';

/**
 * One exchange per code, even when React runs the effect twice (StrictMode) or the
 * component remounts: a code works only once, and the pending login is taken on first use.
 */
const exchanges = new Map<string, Promise<string>>();

const TEXT: Record<LoginFailure, { title: MessageKey; text: MessageKey }> = {
  cancelled: { title: 'account.callback.cancelled', text: 'account.callback.cancelledText' },
  expired: { title: 'account.callback.failed', text: 'account.callback.expiredText' },
  failed: { title: 'account.callback.failed', text: 'account.callback.failedText' },
};

/** Back from Battle.net: swaps the code for the user's tokens, then returns to their page */
export function LoginCallback({ params }: { params: CallbackParams }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [failure, setFailure] = useState<LoginFailure | null>(null);

  useEffect(() => {
    const key = params.code ?? params.error ?? params.state ?? '';
    let exchange = exchanges.get(key);
    if (!exchange) {
      exchange = completeLogin(params, queryClient);
      exchanges.set(key, exchange);
    }
    let live = true;
    exchange.then(
      (returnTo) => {
        if (live) void navigate({ href: returnTo, replace: true });
      },
      (err: unknown) => {
        if (live) setFailure(err instanceof LoginError ? err.reason : 'failed');
      },
    );
    return () => {
      live = false;
    };
  }, [params, navigate, queryClient]);

  if (!failure) {
    return (
      <Page>
        <div className={styles.working}>
          <LoadingDots label={t('account.callback.working')} />
        </div>
      </Page>
    );
  }

  const text = TEXT[failure];
  return (
    <Page>
      <PageTitle>{t(text.title)}</PageTitle>
      <Muted>{t(text.text)}</Muted>
      <div>
        <LoginButton label="account.tryAgain" />
      </div>
    </Page>
  );
}
