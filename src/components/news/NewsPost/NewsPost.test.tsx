// @vitest-environment node
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { NewsPost } from './NewsPost';

const POST = {
  id: 1,
  html: '<p>Hotfixes <strong>deployed</strong></p><script>alert(1)</script>',
  author: 'Blizzard',
  authorTitle: 'Community Manager',
  avatarUrl: null,
  createdAt: '2026-12-24T10:00:00Z',
  updatedAt: null,
  url: 'https://us.forums.blizzard.com/en/wow/t/1',
};

vi.mock('@/api/useQuery', () => ({ useQuery: () => ({ data: POST, isError: false }) }));
vi.mock('@/i18n/useI18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }));
vi.mock('@/lib/ui/useDates', () => ({ useDates: () => ({}) }));
vi.mock('@/components/news/newsParts/newsParts', () => ({ Posted: () => null }));

describe('NewsPost on the server', () => {
  it('renders the post without its body, which needs the DOM, instead of throwing', () => {
    // A Node server: no DOMParser, no document.
    expect(typeof DOMParser).toBe('undefined');

    const html = renderToString(<NewsPost id={1} />);

    expect(html).toContain('Community Manager');
    expect(html).toContain('news.onForum');
    expect(html).not.toContain('Hotfixes');
    expect(html).not.toContain('<script');
  });
});
