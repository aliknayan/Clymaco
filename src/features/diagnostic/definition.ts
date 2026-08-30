import { z } from 'zod';

/**
 * The questionnaire lives in seed/questionnaires as versioned JSON, never in
 * code. This file is the schema that JSON must satisfy, and the loader that
 * refuses to serve a definition which does not.
 */

const optionSchema = z.object({
  value: z.string().min(1).max(64),
  label: z.string().min(1).max(200),
});

const showIfSchema = z.object({
  /** Id of an earlier question, resolved inside the same repeat instance first. */
  question: z.string().min(1),
  op: z.enum(['eq', 'neq', 'in', 'not_in', 'includes_any', 'excludes_all']),
  value: z.union([z.string(), z.array(z.string())]),
});

const base = {
  id: z.string().min(1).max(64),
  label: z.string().min(1).max(300),
  help: z.string().max(400).optional(),
  required: z.boolean(),
  showIf: showIfSchema.optional(),
};

const freeTextSchema = z.object({
  ...base,
  type: z.enum(['text', 'textarea', 'email', 'tel']),
  maxLength: z.number().int().positive().max(8000).optional(),
});

const singleSelectSchema = z.object({
  ...base,
  type: z.literal('single_select'),
  options: z.array(optionSchema).min(2),
});

const multiSelectSchema = z.object({
  ...base,
  type: z.enum(['multi_select', 'country_multi_select']),
  options: z.array(optionSchema).min(2),
  min: z.number().int().nonnegative().optional(),
  max: z.number().int().positive().optional(),
});

export const questionSchema = z.discriminatedUnion('type', [
  freeTextSchema,
  singleSelectSchema,
  multiSelectSchema,
]);

export const stageSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().min(1).max(120),
  /** Repeats this stage once per value selected in the `over` question. */
  repeat: z.object({ over: z.string().min(1), as: z.string().min(1).max(32) }).optional(),
  questions: z.array(questionSchema).min(1),
});

export const questionnaireSchema = z.object({
  id: z.string().min(1).max(64),
  version: z.string().min(1).max(16),
  title: z.string().min(1).max(200),
  intro: z.string().max(400).optional(),
  stages: z.array(stageSchema).min(1),
});

export type Option = z.infer<typeof optionSchema>;
export type ShowIf = z.infer<typeof showIfSchema>;
export type Question = z.infer<typeof questionSchema>;
export type Stage = z.infer<typeof stageSchema>;
export type Questionnaire = z.infer<typeof questionnaireSchema>;

export class QuestionnaireError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuestionnaireError';
  }
}

/**
 * Structural checks the Zod schema cannot express. Each of these is an authoring
 * mistake that would otherwise show up as a blank screen in front of a customer.
 */
export function assertCoherent(definition: Questionnaire): Questionnaire {
  const seen = new Map<string, number>();

  definition.stages.forEach((stage, stageIndex) => {
    for (const question of stage.questions) {
      if (seen.has(question.id)) {
        throw new QuestionnaireError(`duplicate question id ${question.id}`);
      }
      seen.set(question.id, stageIndex);
    }

    if (stage.repeat) {
      const sourceStage = seen.get(stage.repeat.over);
      if (sourceStage === undefined || sourceStage >= stageIndex) {
        throw new QuestionnaireError(
          `stage ${stage.id} repeats over ${stage.repeat.over}, which is not answered before it`,
        );
      }
      const source = findQuestion(definition, stage.repeat.over);
      if (source.type !== 'multi_select' && source.type !== 'country_multi_select') {
        throw new QuestionnaireError(
          `stage ${stage.id} repeats over ${stage.repeat.over}, which is not a multi select`,
        );
      }
    }

    for (const question of stage.questions) {
      if (!question.showIf) continue;
      const referenced = seen.get(question.showIf.question);
      if (referenced === undefined) {
        throw new QuestionnaireError(
          `question ${question.id} depends on ${question.showIf.question}, which is not defined before it`,
        );
      }
      const arrayOps = ['in', 'not_in', 'includes_any', 'excludes_all'];
      const needsArray = arrayOps.includes(question.showIf.op);
      if (needsArray !== Array.isArray(question.showIf.value)) {
        throw new QuestionnaireError(
          `question ${question.id} uses ${question.showIf.op} with the wrong value shape`,
        );
      }
    }
  });

  return definition;
}

export function findQuestion(definition: Questionnaire, questionId: string): Question {
  for (const stage of definition.stages) {
    for (const question of stage.questions) {
      if (question.id === questionId) return question;
    }
  }
  throw new QuestionnaireError(`no question ${questionId}`);
}

export function parseQuestionnaire(input: unknown): Questionnaire {
  const parsed = questionnaireSchema.safeParse(input);
  if (!parsed.success) {
    throw new QuestionnaireError(`invalid questionnaire: ${parsed.error.issues[0]?.message}`);
  }
  return assertCoherent(parsed.data);
}
