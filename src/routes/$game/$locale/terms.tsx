import { createFileRoute } from '@tanstack/react-router';
import { LegalPage } from '@/components/pages/LegalPage/LegalPage';
import { loadLegalDocument } from '@/legal/load';
import { pageHead } from '@/lib/site/seo';

export const Route = createFileRoute('/$game/$locale/terms')({
  loader: ({ context }) => loadLegalDocument(context.locale.slug, 'terms'),
  head: (ctx) => pageHead(ctx, 'terms'),
  component: function Page() {
    return <LegalPage title="legal.terms" loaded={Route.useLoaderData()} />;
  },
});
