import { describe, expect, it } from 'vitest';
import { forumHtml } from './forumHtml';

describe('forum post HTML', () => {
  it('keeps the formatting of a hotfix post', () => {
    const html =
      '<p><strong>Housing</strong></p>\n<ul>\n<li>Fixed <em>an</em> issue.\n<ul><li>Note</li></ul></li>\n</ul>';
    expect(forumHtml(html)).toBe(html);
  });

  it('drops scripts, handlers, styles and frames with their content', () => {
    const out = forumHtml(
      '<p onclick="x()" style="color:red">Hi<script>alert(1)</script></p><iframe src="https://e.com"></iframe><style>p{}</style>',
    );
    expect(out).toBe('<p>Hi</p>');
  });

  it('keeps http(s) links, opening a new tab without the opener; unwraps the rest', () => {
    expect(forumHtml('<a href="https://wowhead.com/x" class="c">W</a>')).toBe(
      '<a href="https://wowhead.com/x" target="_blank" rel="noopener noreferrer nofollow">W</a>',
    );
    expect(forumHtml('<p><a href="javascript:alert(1)">J</a></p>')).toBe('<p>J</p>');
  });

  it('keeps https images only, lazy, with alt, size and an emoji or avatar class', () => {
    expect(
      forumHtml(
        '<img src="https://e.com/a.png" alt="A" width="20" height="x" class="emoji only-emoji" onerror="y()">',
      ),
    ).toBe('<img src="https://e.com/a.png" alt="A" loading="lazy" width="20" class="emoji">');
    expect(
      forumHtml('<p>T<img src="http://e.com/a.png"><img src="data:image/png;base64,AA"></p>'),
    ).toBe('<p>T</p>');
  });

  it("keeps a quote's title and text, drops its controls and image captions", () => {
    const out = forumHtml(
      '<aside class="quote no-group" data-post="274"><div class="title">Stacyxo:<div class="quote-controls"></div></div><blockquote><p>we is cookin</p></blockquote></aside>' +
        '<div class="lightbox-wrapper"><a class="lightbox" href="https://e.com/big.png"><img src="https://e.com/s.png" alt="s"><div class="meta"><svg></svg><span>image 1920×1080 300 KB</span></div></a></div>',
    );
    expect(out).toBe(
      '<aside class="quote"><div class="title">Stacyxo:</div><blockquote><p>we is cookin</p></blockquote></aside>' +
        '<a href="https://e.com/big.png" target="_blank" rel="noopener noreferrer nofollow"><img src="https://e.com/s.png" alt="s" loading="lazy"></a>',
    );
  });

  it('is null when nothing is left', () => {
    expect(forumHtml('<script>x</script>  ')).toBeNull();
  });
});
