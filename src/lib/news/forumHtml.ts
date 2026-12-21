/**
 * A Blizzard forum post's HTML (`/news/forum-post`'s `html`: the forum's own, links and images
 * made absolute, not sanitized), made safe to show on our page. As the Wowhead tooltips
 * (`lib/wowhead/wowheadTooltipHtml.ts`), it is rebuilt from an allow-list, never inserted as it
 * is:
 * - kept: text formatting, lists, headings, quotes, code, tables, spoilers (details);
 * - links: `http(s)` only, opening a new tab, without the opener or a referrer;
 * - images: `https` only, lazy, with their alt text and size; an emoji keeps its class;
 * - a quote (`aside.quote`): its title (the quoted player) and its text;
 * - dropped with their content: anything that can run or load something (script, style,
 *   iframe, svg, forms…) and the forum's image captions (`.meta`, "image 1920×1080 300 KB");
 * - every other tag is unwrapped to its content, every other attribute and comment dropped.
 */

const KEEP = new Set([
  'P',
  'BR',
  'HR',
  'STRONG',
  'B',
  'EM',
  'I',
  'U',
  'S',
  'DEL',
  'INS',
  'SUB',
  'SUP',
  'UL',
  'OL',
  'LI',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'BLOCKQUOTE',
  'PRE',
  'CODE',
  'TABLE',
  'THEAD',
  'TBODY',
  'TR',
  'TH',
  'TD',
  'DETAILS',
  'SUMMARY',
]);

const DROP = new Set([
  'SCRIPT',
  'STYLE',
  'IFRAME',
  'FRAME',
  'OBJECT',
  'EMBED',
  'SVG',
  'MATH',
  'FORM',
  'INPUT',
  'BUTTON',
  'SELECT',
  'TEXTAREA',
  'NOSCRIPT',
  'TEMPLATE',
  'LINK',
  'META',
  'VIDEO',
  'AUDIO',
  'CANVAS',
]);

const classes = (el: Element) => (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean);
const size = (v: string | null) => (v && /^\d{1,4}$/.test(v) ? v : null);

function rebuild(source: Node, into: Node, doc: Document): void {
  for (const node of Array.from(source.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      into.appendChild(doc.createTextNode(node.textContent ?? ''));
      continue;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue; // comments and the rest
    const el = node as Element;
    const tag = el.tagName.toUpperCase();
    if (DROP.has(tag) || classes(el).includes('meta')) continue;

    if (KEEP.has(tag)) {
      const copy = doc.createElement(tag.toLowerCase());
      rebuild(el, copy, doc);
      into.appendChild(copy);
    } else if (tag === 'A') {
      const href = el.getAttribute('href') ?? '';
      if (!/^https?:\/\//i.test(href)) {
        rebuild(el, into, doc);
        continue;
      }
      const a = doc.createElement('a');
      a.setAttribute('href', href);
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer nofollow');
      rebuild(el, a, doc);
      into.appendChild(a);
    } else if (tag === 'IMG') {
      const src = el.getAttribute('src') ?? '';
      if (!/^https:\/\//i.test(src)) continue;
      const img = doc.createElement('img');
      img.setAttribute('src', src);
      img.setAttribute('alt', el.getAttribute('alt') ?? '');
      img.setAttribute('loading', 'lazy');
      for (const attr of ['width', 'height']) {
        const v = size(el.getAttribute(attr));
        if (v) img.setAttribute(attr, v);
      }
      const kind = classes(el).find((c) => c === 'emoji' || c === 'avatar');
      if (kind) img.setAttribute('class', kind);
      into.appendChild(img);
    } else if (tag === 'ASIDE' && classes(el).includes('quote')) {
      const aside = doc.createElement('aside');
      aside.setAttribute('class', 'quote');
      rebuild(el, aside, doc);
      into.appendChild(aside);
    } else if (tag === 'DIV' && classes(el).includes('title')) {
      const title = doc.createElement('div');
      title.setAttribute('class', 'title');
      rebuild(el, title, doc);
      into.appendChild(title);
    } else {
      rebuild(el, into, doc);
    }
  }
}

/** The safe HTML of a forum post; null when nothing is left to show */
export function forumHtml(raw: string): string | null {
  const parsed = new DOMParser().parseFromString(raw, 'text/html');
  const out = document.implementation.createHTMLDocument('');
  const root = out.createElement('div');
  rebuild(parsed.body, root, out);
  return root.textContent?.trim() || root.querySelector('img') ? root.innerHTML : null;
}
