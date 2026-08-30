'use server';

/**
 * @cross-org A diagnostic response is created by somebody who is not signed in
 * and belongs to no org until it converts, so it cannot be written through a
 * tenant scope.
 */
import { headers } from 'next/headers';
import { z } from 'zod';
import { db } from '@/lib/db';
import { pruneAnswers, validateAll } from './engine';
import { currentQuestionnaire } from './questionnaire';
import { diagnosticResponses } from './schema';
import type { Answers } from './types';

const answerValueSchema = z.union([z.string().max(8000), z.array(z.string().max(64)).max(64)]);

const submitSchema = z.object({
  answers: z.record(z.string().max(96), answerValueSchema),
  meta: z
    .object({
      source: z.string().max(64).optional(),
      utmSource: z.string().max(64).optional(),
      utmMedium: z.string().max(64).optional(),
      utmCampaign: z.string().max(64).optional(),
    })
    .optional(),
});

export type SubmitResult =
  | { ok: true; id: string }
  | { ok: false; error: string; issues?: { key: string; message: string }[] };

function text(answers: Answers, key: string): string | null {
  const value = answers[key];
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Stores one completed diagnostic.
 *
 * Everything the browser sends is re-validated here against the same definition
 * the browser rendered, because the browser is not to be trusted about which
 * questions it was supposed to ask.
 *
 * No verdict is computed. Phase 5 wires this to the determination engine.
 */
export async function submitDiagnosticAction(input: unknown): Promise<SubmitResult> {
  const parsed = submitSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: 'That submission was not readable.' };

  const definition = currentQuestionnaire();
  const answers = pruneAnswers(definition, parsed.data.answers);

  const issues = validateAll(definition, answers);
  if (issues.length > 0) {
    return {
      ok: false,
      error: 'Some answers are still needed.',
      issues: issues.map((issue) => ({ key: issue.key, message: issue.message })),
    };
  }

  const requestHeaders = await headers();
  const now = new Date();

  const inserted = await db
    .insert(diagnosticResponses)
    .values({
      questionnaireId: definition.id,
      questionnaireVersion: definition.version,
      answers,
      status: 'completed',
      companyName: text(answers, 'company_name'),
      contactEmail: text(answers, 'contact_email')?.toLowerCase() ?? null,
      contactPhone: text(answers, 'contact_phone'),
      source: parsed.data.meta?.source ?? null,
      utmSource: parsed.data.meta?.utmSource ?? null,
      utmMedium: parsed.data.meta?.utmMedium ?? null,
      utmCampaign: parsed.data.meta?.utmCampaign ?? null,
      referrer: requestHeaders.get('referer'),
      startedAt: now,
      completedAt: now,
      updatedAt: now,
    })
    .returning({ id: diagnosticResponses.id });

  const id = inserted[0]?.id;
  if (!id) return { ok: false, error: 'That did not save. Please try again.' };

  return { ok: true, id };
}
