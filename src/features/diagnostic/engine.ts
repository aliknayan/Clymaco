import {
  findQuestion,
  type Answers,
  type AnswerValue,
  type Question,
  type Questionnaire,
  type ShowIf,
} from './types';

/**
 * The answer key for a question. Questions inside a repeated stage are stored
 * once per instance, keyed `questionId@INSTANCE`, so a per country answer can
 * never be silently overwritten by the next country.
 */
export function answerKey(questionId: string, instance?: string): string {
  return instance ? `${questionId}@${instance}` : questionId;
}

export type ScreenInstance = { value: string; label: string };

export type Screen = {
  key: string;
  questionId: string;
  stageId: string;
  stageTitle: string;
  instance?: ScreenInstance;
  label: string;
  help?: string;
  question: Question;
};

function asArray(value: AnswerValue | undefined): string[] {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string' && value.length > 0) return [value];
  return [];
}

function interpolate(text: string, instance: ScreenInstance | undefined, as: string): string {
  if (!instance) return text;
  return text.replaceAll(`{${as}}`, instance.label);
}

/**
 * Evaluates a showIf. A condition against an unanswered question is false, not
 * unknown: a question the customer has not reached yet must not reveal a later
 * one. This is display logic and shares nothing with the rule engine, which
 * treats a missing fact as unknown and refuses to decide.
 */
export function evaluateShowIf(condition: ShowIf, answers: Answers, instance?: string): boolean {
  const scoped = answers[answerKey(condition.question, instance)];
  const raw: AnswerValue | undefined = scoped === undefined ? answers[condition.question] : scoped;

  const expected = condition.value;
  switch (condition.op) {
    case 'eq':
      return raw === expected;
    case 'neq':
      return raw !== expected;
    case 'in':
      return typeof raw === 'string' && Array.isArray(expected) && expected.includes(raw);
    case 'not_in':
      return typeof raw === 'string' && Array.isArray(expected) && !expected.includes(raw);
    case 'includes_any':
      return Array.isArray(expected) && asArray(raw).some((value) => expected.includes(value));
    case 'excludes_all':
      return Array.isArray(expected) && !asArray(raw).some((value) => expected.includes(value));
  }
}

/**
 * Expands the definition into the ordered list of screens this particular set of
 * answers produces. Repeated stages expand once per selected value, in the order
 * the definition lists the options, so the flow is stable between renders.
 */
export function buildScreens(definition: Questionnaire, answers: Answers): Screen[] {
  const screens: Screen[] = [];

  for (const stage of definition.stages) {
    const instances: (ScreenInstance | undefined)[] = [];

    if (stage.repeat) {
      const source = findQuestion(definition, stage.repeat.over);
      const selected = new Set(asArray(answers[stage.repeat.over]));
      const options = 'options' in source ? source.options : [];
      for (const option of options) {
        if (selected.has(option.value)) instances.push(option);
      }
    } else {
      instances.push(undefined);
    }

    for (const instance of instances) {
      for (const question of stage.questions) {
        if (question.showIf && !evaluateShowIf(question.showIf, answers, instance?.value)) {
          continue;
        }
        const as = stage.repeat?.as ?? 'value';
        screens.push({
          key: answerKey(question.id, instance?.value),
          questionId: question.id,
          stageId: stage.id,
          stageTitle: stage.title,
          ...(instance ? { instance } : {}),
          label: interpolate(question.label, instance, as),
          ...(question.help ? { help: interpolate(question.help, instance, as) } : {}),
          question,
        });
      }
    }
  }

  return screens;
}

/** Returns an error message, or null when the answer is acceptable. */
export function validateAnswer(question: Question, value: AnswerValue): string | null {
  switch (question.type) {
    case 'text':
    case 'textarea':
    case 'tel': {
      const text = typeof value === 'string' ? value.trim() : '';
      if (!text) return question.required ? 'This one is needed.' : null;
      if (question.maxLength && text.length > question.maxLength) {
        return `Please keep this under ${question.maxLength} characters.`;
      }
      return null;
    }
    case 'email': {
      const text = typeof value === 'string' ? value.trim() : '';
      if (!text) return question.required ? 'We need an email to send the result to.' : null;
      if (question.maxLength && text.length > question.maxLength) {
        return `Please keep this under ${question.maxLength} characters.`;
      }
      // Deliberately loose. The address is verified by the result reaching it.
      return /^[^@\s]+@[^@\s.]+\.[^@\s]+$/.test(text) ? null : 'That does not look like an email.';
    }
    case 'single_select': {
      if (typeof value !== 'string' || !value) {
        return question.required ? 'Pick one.' : null;
      }
      return question.options.some((option) => option.value === value)
        ? null
        : 'That is not one of the choices.';
    }
    case 'multi_select':
    case 'country_multi_select': {
      const values = Array.isArray(value) ? value : [];
      const allowed = new Set(question.options.map((option) => option.value));
      if (values.some((entry) => !allowed.has(entry))) return 'That is not one of the choices.';
      if (new Set(values).size !== values.length) return 'That choice is listed twice.';
      const min = question.min ?? (question.required ? 1 : 0);
      if (values.length < min) {
        return min === 1 ? 'Tick at least one.' : `Tick at least ${min}.`;
      }
      if (question.max && values.length > question.max) {
        return `Tick no more than ${question.max}.`;
      }
      return null;
    }
  }
}

export type ValidationIssue = { key: string; label: string; message: string };

/**
 * Validates every screen the current answers produce. Answers belonging to
 * screens that are no longer shown, because an earlier answer changed, are not
 * validated and are dropped by `pruneAnswers` before storage.
 */
export function validateAll(definition: Questionnaire, answers: Answers): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  for (const screen of buildScreens(definition, answers)) {
    const message = validateAnswer(screen.question, answers[screen.key] ?? null);
    if (message) issues.push({ key: screen.key, label: screen.label, message });
  }
  return issues;
}

/** Drops answers to questions the current path no longer asks. */
export function pruneAnswers(definition: Questionnaire, answers: Answers): Answers {
  const live = new Set(buildScreens(definition, answers).map((screen) => screen.key));
  const pruned: Answers = {};
  for (const [key, value] of Object.entries(answers)) {
    if (live.has(key)) pruned[key] = value;
  }
  return pruned;
}

/** Index of the first screen that is not yet acceptably answered. */
export function firstIncompleteIndex(definition: Questionnaire, answers: Answers): number {
  const screens = buildScreens(definition, answers);
  for (let index = 0; index < screens.length; index += 1) {
    const screen = screens[index];
    if (!screen) continue;
    if (validateAnswer(screen.question, answers[screen.key] ?? null)) return index;
  }
  return screens.length;
}
