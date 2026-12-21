import { createFileRoute } from '@tanstack/react-router';
import { LegalPage } from '@/components/pages/LegalPage/LegalPage';
import { loadLegalDocument } from '@/legal/load';
import { pageHead } from '@/lib/site/seo';

export const Route = createFileRoute('/$game/$locale/privacy')({
  loader: ({ context }) => loadLegalDocument(context.locale.slug, 'privacy'),
  head: (ctx) => pageHead(ctx, 'privacy'),
  component: function Page() {
    return <LegalPage title="legal.privacy" loaded={Route.useLoaderData()} />;
  },
});
