import definitionJson from '../../../seed/questionnaires/exposure-v1.json';
import { parseQuestionnaire, type Questionnaire } from './definition';

/**
 * The live questionnaire. Parsed at import, so a malformed definition fails the
 * build rather than showing a customer a blank screen.
 */
export const exposureV1: Questionnaire = parseQuestionnaire(definitionJson);

export function currentQuestionnaire(): Questionnaire {
  return exposureV1;
}
