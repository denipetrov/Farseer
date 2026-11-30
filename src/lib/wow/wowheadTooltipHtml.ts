/**
 * Wowhead's tooltip HTML, made safe to show on our page. It comes from another site, so it
 * is rebuilt from an allow-list instead of inserted as it is:
 * - kept: the layout tags Wowhead uses (tables, div, span, b, br), with only the classes
 *   our tooltip styles (`whtt-name`, `q`, `q0`–`q9`, `wowhead-tooltip-requirements`, and
 *   for items `indent` and `whtt-sellprice`);
 * - links are unwrapped to their text (the slot itself is the link to Wowhead);
 * - every other attribute (`href`, `style`, `on…`) and every comment are dropped;
 * - any other tag goes with its content when it can run or load something (script, style,
 *   iframe, img, svg…), and is unwrapped to its content otherwise.
 */

const KEEP = new Set(['TABLE', 'TBODY', 'THEAD', 'TR', 'TD', 'TH', 'DIV', 'SPAN', 'B', 'BR']);
const UNWRAP = new Set(['A', 'I', 'EM', 'STRONG', 'SMALL', 'P', 'FONT', 'U']);
const CLASS = /^(whtt-name|q\d?|wowhead-tooltip-requirements|indent|whtt-sellprice)$/;

function rebuild(source: Node, into: Node, doc: Document): void {
  for (const node of Array.from(source.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      into.appendChild(doc.createTextNode(node.textContent ?? ''));
      continue;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue; // comments and the rest
    const el = node as Element;
    if (KEEP.has(el.tagName)) {
      const copy = doc.createElement(el.tagName.toLowerCase());
      const classes = (el.getAttribute('class') ?? '').split(/\s+/).filter((c) => CLASS.test(c));
      if (classes.length) copy.setAttribute('class', classes.join(' '));
      rebuild(el, copy, doc);
      into.appendChild(copy);
    } else if (UNWRAP.has(el.tagName)) {
      rebuild(el, into, doc);
    }
  }
}

/** The safe HTML of a Wowhead tooltip; null when nothing readable is left */
export function wowheadTooltipHtml(raw: string): string | null {
  const parsed = new DOMParser().parseFromString(raw, 'text/html');
  const out = document.implementation.createHTMLDocument('');
  const root = out.createElement('div');
  rebuild(parsed.body, root, out);
  return root.textContent?.trim() ? root.innerHTML : null;
}

/**
 * An item tooltip's set, for what the player wears (Wowhead's tooltip API ignores worn
 * pieces, so its set line reads "(0/5)"): the count from the pieces worn, those pieces
 * brightened (`q1`) and the others left grey, and the set bonuses reached ("(2) Set …" with
 * two or more worn) green (`q2`). `html` is wowheadTooltipHtml's; `worn` the worn pieces'
 * names. Anything else is left as it is.
 */
export function withWornSet(html: string, worn: readonly string[]): string {
  if (!worn.length) return html;
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const root = doc.body.firstElementChild!;
  const wornSet = new Set(worn.map((n) => n.trim()));
  const list = root.querySelector('.indent');
  if (!list) return html;
  let count = 0;
  for (const piece of Array.from(list.children).filter((el) => el.tagName === 'SPAN')) {
    if (!wornSet.has(piece.textContent?.trim() ?? '')) continue;
    piece.setAttribute('class', 'q1');
    count++;
  }
  // The set's name and "(0/5)": the span just before the list
  for (const span of Array.from(root.querySelectorAll('span.q'))) {
    const text = span.lastChild;
    if (text?.nodeType === Node.TEXT_NODE && /\(\d+\/\d+\)/.test(text.textContent ?? ''))
      text.textContent = text.textContent!.replace(
        /\((\d+)\/(\d+)\)/,
        (_, _n, of) => `(${count}/${of})`,
      );
  }
  // "(2) Set …", "(4) Set …": green once that many pieces are worn
  for (const bonus of Array.from(root.querySelectorAll('span'))) {
    const need = /^\((\d+)\)\s/.exec(bonus.textContent ?? '');
    if (need && !bonus.querySelector('span') && count >= Number(need[1]))
      bonus.setAttribute('class', 'q2');
  }
  return root.innerHTML;
}
