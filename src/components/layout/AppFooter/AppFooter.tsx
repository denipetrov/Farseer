import '@fontsource/caveat/400.css';
// Korean's and Chinese handwriting: linked only on those languages' pages (lib/site/scriptFonts)
import { Link } from '@tanstack/react-router';
import logoUrl from '@/assets/images/logo/rankwarden-logo.svg';
import { consentSettingsAvailable, openConsentSettings } from '@/lib/google/google';
import { useI18n } from '@/i18n/useI18n';
import { useGameMode } from '@/preferences/useGameMode';
import styles from './AppFooter.module.css';
import { useSite } from '@/lib/site/site';
import { useSiteSlogans } from '@/lib/site/slogans';
import { useNow } from '@/lib/ui/clock';

/**
 * The site footer: the logo (home of the current game mode) with the slogan below it, and
 * the legal links: Privacy Policy and Terms of Service, and Cookie settings (reopens Google's
 * consent banner; only where AdSense is configured). Below, the copyright and the
 * Blizzard trademark notice (the year is the current one).
 *
 * The slogan, one of `SLOGANS` at random each load (never the home page's; the user,
 * 2026-11-28), without quote marks (the user), grey, in a handwritten font. The
 * fonts are self-hosted (fontsource, OFL): Caveat for Latin and Cyrillic, Nanum Pen Script
 * for Korean, Ma Shan Zheng for Chinese. Each is split by character range, so a page
 * downloads only the glyphs it shows.
 *
 * It sits at the bottom of the window on short pages: `#root` is a column and the page
 * content between header and footer grows (`__root.tsx`).
 */
export function AppFooter() {
  const { t } = useI18n();
  const now = useNow();
  const slogans = useSiteSlogans();
  const site = useSite();
  const [mode] = useGameMode();

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.brand}>
          <Link to={`/$game/$locale/${mode}`} params={site} aria-label={t('app.home')}>
            <img loading="lazy" src={logoUrl} alt="Rankwarden" />
          </Link>
          <p className={styles.slogan}>{t(slogans.footer)}</p>
        </div>

        <nav className={styles.legal} aria-label={t('footer.legal')}>
          <Link to="/$game/$locale/privacy" params={site}>
            {t('legal.privacy')}
          </Link>
          <Link to="/$game/$locale/terms" params={site}>
            {t('legal.terms')}
          </Link>
          {consentSettingsAvailable() && (
            <button type="button" className={styles.linkButton} onClick={openConsentSettings}>
              {t('footer.cookieSettings')}
            </button>
          )}
        </nav>
      </div>

      <div className={styles.notice}>
        <p>{t('footer.copyright', { year: new Date(now).getUTCFullYear() })}</p>
        <p>{t('footer.notAffiliated')}</p>
      </div>
    </footer>
  );
}
