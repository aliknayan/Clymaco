import { describe, expect, it } from 'vitest';
import {
  answerKey,
  buildScreens,
  evaluateShowIf,
  firstIncompleteIndex,
  pruneAnswers,
  validateAll,
  validateAnswer,
} from './engine';
import { parseQuestionnaire, QuestionnaireError } from './definition';
import { currentQuestionnaire } from './questionnaire';
import type { Answers, Question, Questionnaire, ShowIf } from './types';

const definition = currentQuestionnaire();

const twoCountries: Answers = {
  company_name: 'Alpha Exports',
  country: 'IN',
  role: 'MANUFACTURER_EXPORTER',
  markets: ['DE', 'GB'],
};

describe('the live questionnaire', () => {
  it('parses and passes the coherence checks', () => {
    expect(definition.id).toBe('exposure');
    expect(definition.version).toBe('v1');
    expect(definition.stages.length).toBeGreaterThan(0);
  });

  it('asks nothing about markets before markets are chosen', () => {
    const screens = buildScreens(definition, {});
    const beforeMarkets = screens.findIndex((screen) => screen.questionId === 'markets');
    expect(beforeMarkets).toBeGreaterThan(-1);
    expect(screens.some((screen) => screen.questionId === 'channel')).toBe(false);
  });

  it('asks for the email only once, and only at the end', () => {
    const screens = buildScreens(definition, twoCountries);
    const emailScreens = screens.filter((screen) => screen.questionId === 'contact_email');
    expect(emailScreens).toHaveLength(1);
    expect(screens.at(-2)?.questionId).toBe('contact_email');
  });

  it('uses no legal terms in anything shown to the public', () => {
    const text = JSON.stringify(definition).toLowerCase();
    for (const term of [
      'epr',
      'directive',
      'regulation',
      'article',
      'ppwr',
      'verdict',
      'obligat',
    ]) {
      expect(text).not.toContain(term);
    }
  });
});

describe('per country repetition', () => {
  it('asks the channel questions once for each country chosen', () => {
    const screens = buildScreens(definition, twoCountries);
    const channels = screens.filter((screen) => screen.questionId === 'channel');
    expect(channels.map((screen) => screen.instance?.value)).toEqual(['DE', 'GB']);
  });

  it('puts the country name into the question', () => {
    const screens = buildScreens(definition, twoCountries);
    const german = screens.find((screen) => screen.key === answerKey('channel', 'DE'));
    expect(german?.label).toContain('Germany');
    expect(german?.label).not.toContain('{country}');
  });

  it('keeps each country answer under its own key', () => {
    const answers: Answers = {
      ...twoCountries,
      'channel@DE': 'IMPORTER_OF_RECORD',
      'channel@GB': 'DIRECT_TO_CONSUMER',
    };
    expect(answers[answerKey('channel', 'DE')]).toBe('IMPORTER_OF_RECORD');
    expect(answers[answerKey('channel', 'GB')]).toBe('DIRECT_TO_CONSUMER');
  });

  it('drops the questions for a country that is deselected', () => {
    const answers: Answers = {
      ...twoCountries,
      'channel@DE': 'IMPORTER_OF_RECORD',
      'channel@GB': 'DIRECT_TO_CONSUMER',
    };
    const narrowed: Answers = { ...answers, markets: ['DE'] };
    const pruned = pruneAnswers(definition, narrowed);
    expect(pruned['channel@DE']).toBe('IMPORTER_OF_RECORD');
    expect(pruned['channel@GB']).toBeUndefined();
  });

  it('follows the option order, not the order the customer ticked', () => {
    const screens = buildScreens(definition, { ...twoCountries, markets: ['GB', 'DE'] });
    const channels = screens.filter((screen) => screen.questionId === 'channel');
    expect(channels.map((screen) => screen.instance?.value)).toEqual(['DE', 'GB']);
  });
});

describe('conditional display', () => {
  it('asks about recycled content only when plastic is present', () => {
    const withPlastic = buildScreens(definition, {
      ...twoCountries,
      materials: ['PLASTIC_FILM'],
    });
    const withoutPlastic = buildScreens(definition, {
      ...twoCountries,
      materials: ['PAPER_BOARD'],
    });
    expect(withPlastic.some((screen) => screen.questionId === 'recycled_known')).toBe(true);
    expect(withoutPlastic.some((screen) => screen.questionId === 'recycled_known')).toBe(false);
  });

  it('asks for the buyer letter only when a buyer has asked', () => {
    const asked = buildScreens(definition, { ...twoCountries, buyer_asked: 'ASKED_UNANSWERED' });
    const notAsked = buildScreens(definition, { ...twoCountries, buyer_asked: 'NOT_ASKED' });
    expect(asked.some((screen) => screen.questionId === 'buyer_letter')).toBe(true);
    expect(notAsked.some((screen) => screen.questionId === 'buyer_letter')).toBe(false);
  });

  it('treats an unanswered question as not matching, so nothing reveals early', () => {
    expect(evaluateShowIf({ question: 'buyer_asked', op: 'eq', value: 'NOT_ASKED' }, {})).toBe(
      false,
    );
    expect(
      evaluateShowIf({ question: 'materials', op: 'includes_any', value: ['PLASTIC_FILM'] }, {}),
    ).toBe(false);
  });

  it('resolves a reference inside the instance before the global answer', () => {
    const answers: Answers = { channel: 'DISTRIBUTOR', 'channel@DE': 'DIRECT_TO_CONSUMER' };
    const condition = {
      question: 'channel',
      op: 'eq',
      value: 'DIRECT_TO_CONSUMER',
    } satisfies ShowIf;
    expect(evaluateShowIf(condition, answers, 'DE')).toBe(true);
    expect(evaluateShowIf(condition, answers, 'GB')).toBe(false);
  });
});

describe('answer validation', () => {
  const single = {
    id: 'q',
    type: 'single_select',
    label: 'Pick',
    required: true,
    options: [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
    ],
  } satisfies Question;

  it('rejects a value that is not on the list', () => {
    expect(validateAnswer(single, 'c')).toBe('That is not one of the choices.');
    expect(validateAnswer(single, 'a')).toBeNull();
  });

  it('requires an answer where the question is required', () => {
    expect(validateAnswer(single, null)).toBe('Pick one.');
  });

  it('checks the shape of an email without pretending to verify it', () => {
    const email = { id: 'e', type: 'email', label: 'Email', required: true } satisfies Question;
    expect(validateAnswer(email, 'not-an-email')).toBeTruthy();
    expect(validateAnswer(email, 'buyer@example.com')).toBeNull();
  });

  it('rejects duplicates and unknown values in a multi select', () => {
    const multi = {
      id: 'm',
      type: 'multi_select',
      label: 'Pick some',
      required: true,
      min: 1,
      options: [
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B' },
      ],
    } satisfies Question;
    expect(validateAnswer(multi, ['a', 'a'])).toBe('That choice is listed twice.');
    expect(validateAnswer(multi, ['a', 'z'])).toBe('That is not one of the choices.');
    expect(validateAnswer(multi, [])).toBe('Tick at least one.');
    expect(validateAnswer(multi, ['a', 'b'])).toBeNull();
  });

  it('reports every unanswered screen, not just the first', () => {
    const issues = validateAll(definition, twoCountries);
    expect(issues.length).toBeGreaterThan(1);
    expect(issues.every((issue) => issue.message.length > 0)).toBe(true);
  });

  it('points at the first screen that still needs an answer', () => {
    expect(firstIncompleteIndex(definition, {})).toBe(0);
    expect(firstIncompleteIndex(definition, twoCountries)).toBe(4);
  });
});

describe('definition coherence', () => {
  function build(stages: unknown): Questionnaire {
    return parseQuestionnaire({ id: 'x', version: 'v1', title: 'x', stages });
  }

  it('refuses a duplicate question id', () => {
    expect(() =>
      build([
        {
          id: 's',
          title: 'S',
          questions: [
            { id: 'a', type: 'text', label: 'A', required: true },
            { id: 'a', type: 'text', label: 'A again', required: true },
          ],
        },
      ]),
    ).toThrow(QuestionnaireError);
  });

  it('refuses a stage that repeats over a question asked after it', () => {
    expect(() =>
      build([
        {
          id: 's1',
          title: 'S1',
          repeat: { over: 'later', as: 'country' },
          questions: [{ id: 'a', type: 'text', label: 'A', required: true }],
        },
        {
          id: 's2',
          title: 'S2',
          questions: [
            {
              id: 'later',
              type: 'multi_select',
              label: 'Later',
              required: true,
              options: [
                { value: 'x', label: 'X' },
                { value: 'y', label: 'Y' },
              ],
            },
          ],
        },
      ]),
    ).toThrow(QuestionnaireError);
  });

  it('refuses a showIf that uses the wrong value shape', () => {
    expect(() =>
      build([
        {
          id: 's',
          title: 'S',
          questions: [
            { id: 'a', type: 'text', label: 'A', required: true },
            {
              id: 'b',
              type: 'text',
              label: 'B',
              required: true,
              showIf: { question: 'a', op: 'in', value: 'not-an-array' },
            },
          ],
        },
      ]),
    ).toThrow(QuestionnaireError);
  });
});
