import { notFound } from 'next/navigation';
import { findDiagnosticResponse } from '@/features/diagnostic/queries';
import { currentQuestionnaire } from '@/features/diagnostic/questionnaire';
import { findQuestion } from '@/features/diagnostic/definition';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Your check', robots: { index: false, follow: false } };

/**
 * Placeholder result.
 *
 * Phase 3 stores the response and stops. The Exposure Snapshot arrives in phase
 * 5, once the determination engine and a rule pack exist. Until then this page
 * says what happens next and claims nothing about the customer's position.
 */
export default async function CheckResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const response = await findDiagnosticResponse(id);
  if (!response) notFound();

  const definition = currentQuestionnaire();
  const answers = response.answers as Record<string, string | string[] | null>;
  const selected = answers['markets'];
  const marketQuestion = findQuestion(definition, 'markets');
  const options = 'options' in marketQuestion ? marketQuestion.options : [];
  const markets = Array.isArray(selected)
    ? options.filter((option) => selected.includes(option.value))
    : [];

  return (
    <div className="border-rule bg-paper-raised border">
      <div className="border-rule flex items-baseline justify-between border-b px-5 py-3">
        <p className="label">Received</p>
        <span className="mono text-ink-faint text-[11px]">
          REF {response.id.slice(0, 8).toUpperCase()}
        </span>
      </div>

      <div className="px-5 py-6">
        <h1 className="font-sans text-[22px]">Thank you. We have your answers.</h1>
        <p className="mt-3 text-[15px]">
          You told us you sell to {markets.length} {markets.length === 1 ? 'country' : 'countries'}.
          We will read what you sent and write back to{' '}
          <span className="mono">{response.contactEmail}</span> with what it means for each one, and
          whether the duty sits with you or with your buyer.
        </p>

        {markets.length > 0 ? (
          <ul className="mt-5">
            {markets.map((market) => (
              <li key={market.value} className="figrow">
                <span className="mono">{market.value}</span>
                <span>{market.label}</span>
                <span className="leader" />
                <span className="value text-ink-faint">to be assessed</span>
              </li>
            ))}
          </ul>
        ) : null}

        <p className="text-ink-muted border-rule mt-6 border-t pt-4 text-[13px]">
          Keep this reference. If you would rather talk it through, write to{' '}
          <a className="text-house underline" href="mailto:alik@clymaco.com">
            alik@clymaco.com
          </a>
          .
        </p>
      </div>
    </div>
  );
}
