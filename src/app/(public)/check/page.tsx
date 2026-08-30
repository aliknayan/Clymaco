import type { Metadata } from 'next';
import { CheckFlow } from '@/features/diagnostic/ui/check-flow';
import { currentQuestionnaire } from '@/features/diagnostic/questionnaire';

export const metadata: Metadata = {
  title: 'Does this apply to me?',
  description:
    'A short check for exporters. Four minutes, plain language, and it tells you whether the duty is yours or your buyer’s.',
  robots: { index: true, follow: true },
};

export default function CheckPage() {
  return <CheckFlow definition={currentQuestionnaire()} />;
}
