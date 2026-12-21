import { useEffect, useRef, useState, type CSSProperties } from 'react';
import styles from './RollText.module.css';

/** A string's letters as the reader sees them (an accented letter or an emoji is one) */
function letters(text: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

/** The text's words and the spaces between them, in order */
const words = (text: string): string[] => text.split(/(\s+)/).filter(Boolean);

/** How many letters come before word `w` (spaces not counted) */
const before = (all: readonly string[], w: number): number =>
  all.slice(0, w).reduce((n, word) => n + (/^\s+$/.test(word) ? 0 : letters(word).length), 0);

/**
 * A link's text that rolls on hover (the user's reference, 2026-12-18): each letter slides up
 * out of sight as its copy slides in from below, one after another from the left, and back when
 * the pointer leaves. Hover or keyboard focus on the nearest link or button runs it.
 *
 * The server and the first paint get the plain text (search engines and screen readers read
 * the name once, whole); it is split into letters the first time its link is hovered, the
 * plain text then kept for screen readers (not selectable: a copied name is the letters, once)
 * and the letters hidden from them. Split letters
 * start unrolled and are only armed a frame later, so the first hover animates too.
 * Split, a word must not change its width or break inside (the user, 2026-12-21: names in a
 * tight cell jumped to two lines on hover): each word is one unbreakable box, and kerning is
 * off in both forms, as separate letters cannot kern.
 * Without a hover-capable pointer, or with reduced motion, it stays plain text.
 */
export function RollText({ children }: { children: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [split, setSplit] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (split) return;
    const trigger = ref.current?.closest('a, button');
    if (!trigger) return;
    if (!matchMedia('(hover: hover)').matches) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const arm = () => setSplit(true);
    trigger.addEventListener('pointerenter', arm, { once: true });
    trigger.addEventListener('focusin', arm, { once: true });
    return () => {
      trigger.removeEventListener('pointerenter', arm);
      trigger.removeEventListener('focusin', arm);
    };
  }, [split]);

  // Two frames: the letters are laid out unrolled before the hover rule may move them
  useEffect(() => {
    if (!split) return;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setReady(true));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [split]);

  if (!split)
    return (
      <span ref={ref} className={styles.roll}>
        {children}
      </span>
    );

  return (
    <span ref={ref} className={styles.roll}>
      <span className={styles.spoken}>{children}</span>
      <span className={styles.letters} data-ready={ready || undefined} aria-hidden>
        {words(children).map((word, w, all) =>
          // A space stays text, so a long label still wraps between its words, and only there
          /^\s+$/.test(word) ? (
            ' '
          ) : (
            <span key={w} className={styles.word}>
              {letters(word).map((l, i) => (
                <span key={i} className={styles.letter}>
                  {/* Its place in the whole text, for its delay: the one value set from here */}
                  <span
                    className={styles.glyph}
                    style={{ '--i': before(all, w) + i } as CSSProperties}
                  >
                    {l}
                  </span>
                </span>
              ))}
            </span>
          ),
        )}
      </span>
    </span>
  );
}
