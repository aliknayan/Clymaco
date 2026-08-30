export type { Option, Question, Questionnaire, ShowIf, Stage } from './definition';
export { findQuestion, parseQuestionnaire, QuestionnaireError } from './definition';

/** A single answer. Free text and single select store a string, multi select an array. */
export type AnswerValue = string | string[] | null;

/** Keyed by `questionId`, or `questionId@INSTANCE` inside a repeated stage. */
export type Answers = Record<string, AnswerValue>;
