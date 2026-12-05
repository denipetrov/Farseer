import { createFileRoute } from '@tanstack/react-router';
import { LegalPage } from '@/components/pages/LegalPage/LegalPage';
import { loadLegalDocument } from '@/legal/load';

export const Route = createFileRoute('/$game/$locale/terms')({
  loader: ({ context }) => loadLegalDocument(context.locale.slug, 'terms'),
  component: function Page() {
    return <LegalPage title="legal.terms" loaded={Route.useLoaderData()} />;
  },
});
