'use client';

import { useCallback, useEffect, useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { Route } from 'next';
import { buildScreens, firstIncompleteIndex, pruneAnswers, validateAnswer } from '../engine';
import { submitDiagnosticAction } from '../actions';
import type { Screen } from '../engine';
import type { Answers, AnswerValue, Questionnaire } from '../types';

type Phase = 'intro' | 'questions' | 'submitting';

function storageKey(definition: Questionnaire): string {
  return `clymaco.check.${definition.id}.${definition.version}`;
}

function readSaved(definition: Questionnaire): Answers {
  try {
    const raw = window.localStorage.getItem(storageKey(definition));
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return pruneAnswers(definition, parsed as Answers);
  } catch {
    // A corrupt or blocked store must not stop somebody answering the questions.
    return {};
  }
}

export function CheckFlow({ definition }: { definition: Questionnaire }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('intro');
  const [answers, setAnswers] = useState<Answers>({});
  const [index, setIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const [pending, startTransition] = useTransition();

  const screens = useMemo(() => buildScreens(definition, answers), [definition, answers]);
  const screen = screens[Math.min(index, screens.length - 1)];

  useEffect(() => {
    if (phase === 'intro') return;
    try {
      window.localStorage.setItem(storageKey(definition), JSON.stringify(answers));
    } catch {
      // Storage can be full or blocked. Losing the draft is survivable.
    }
  }, [answers, definition, phase]);

  const setAnswer = useCallback((key: string, value: AnswerValue) => {
    setError(null);
    setAnswers((current) => ({ ...current, [key]: value }));
  }, []);

  const goNext = useCallback(() => {
    if (!screen) return;
    const message = validateAnswer(screen.question, answers[screen.key] ?? null);
    if (message) {
      setError(message);
      return;
    }
    setError(null);
    setIndex((current) => current + 1);
  }, [answers, screen]);

  const submit = useCallback(() => {
    setPhase('submitting');
    startTransition(async () => {
      const result = await submitDiagnosticAction({ answers, meta: { source: 'check' } });
      if (result.ok) {
        try {
          window.localStorage.removeItem(storageKey(definition));
        } catch {
          // Nothing to do, the answer is already stored on the server.
        }
        router.push(`/check/${result.id}` as Route);
        return;
      }
      setPhase('questions');
      setError(result.error);
      setIndex(firstIncompleteIndex(definition, answers));
    });
  }, [answers, definition, router]);

  if (phase === 'intro') {
    return (
      <div className="border-rule bg-paper-raised border">
        <div className="border-rule border-b px-5 py-3">
          <p className="label">Free check</p>
          <h1 className="mt-1 font-sans text-[22px]">{definition.title}</h1>
        </div>
        <div className="px-5 py-5">
          {definition.intro ? <p className="text-[15px]">{definition.intro}</p> : null}
          <p className="text-ink-muted mt-3 text-[14px]">
            It takes about four minutes. Your answers stay on this device until you send them, and
            if the answer is that this is your buyer&apos;s problem and not yours, it will say so.
          </p>
          <button
            type="button"
            onClick={() => {
              // The draft is read here, in an event, rather than in an effect on
              // mount: the first client render then matches the server render
              // exactly, and there is no hydration mismatch to paper over.
              const saved = readSaved(definition);
              const next = Object.keys(saved).length > 0 ? saved : answers;
              setRestored(Object.keys(saved).length > 0);
              setAnswers(next);
              setPhase('questions');
              setIndex(firstIncompleteIndex(definition, next));
            }}
            data-action="start"
            className="bg-house-deep text-ink-inverse hover:bg-house mt-6 h-12 w-full font-sans text-[14px] font-semibold"
          >
            Start
          </button>
        </div>
      </div>
    );
  }

  const atEnd = index >= screens.length;
  const position = Math.min(index + 1, screens.length);
  const percent = Math.round((position / Math.max(screens.length, 1)) * 100);

  return (
    <div className="border-rule bg-paper-raised border">
      <div className="border-rule flex items-baseline justify-between border-b px-5 py-2.5">
        <span className="label">{atEnd ? 'Ready to send' : screen?.stageTitle}</span>
        <span className="mono text-ink-faint text-[11px]">
          {position} / {screens.length}
        </span>
      </div>
      <div className="bg-paper-sunken h-1">
        <div className="bg-house h-1" style={{ width: `${percent}%` }} />
      </div>

      <div className="px-5 py-6">
        {restored ? (
          <p className="border-house text-house mb-5 border-l-2 pl-3 text-[13px]">
            Carried on from the answers you left on this device.
          </p>
        ) : null}
        {atEnd || !screen ? (
          <>
            <h2 className="font-sans text-[20px]">That is everything.</h2>
            <p className="text-ink-muted mt-2 text-[14px]">
              Send it and we will show you what it means for each country you sell to.
            </p>
          </>
        ) : (
          <>
            <h2 className="font-sans text-[20px] leading-snug">{screen.label}</h2>
            {screen.help ? <p className="text-ink-muted mt-2 text-[14px]">{screen.help}</p> : null}
            <div
              className="mt-5"
              data-question={screen.questionId}
              data-key={screen.key}
              data-type={screen.question.type}
            >
              <QuestionInput
                screen={screen}
                value={answers[screen.key] ?? null}
                onChange={(value) => setAnswer(screen.key, value)}
                onAdvance={() => setIndex((current) => current + 1)}
              />
            </div>
          </>
        )}

        {error ? <p className="text-red mt-4 text-[13px]">{error}</p> : null}

        <div className="mt-7 flex gap-3">
          <button
            type="button"
            onClick={() => {
              setError(null);
              if (index === 0) setPhase('intro');
              else setIndex((current) => current - 1);
            }}
            disabled={pending}
            data-action="back"
            className="border-rule hover:bg-paper-sunken h-12 px-5 font-sans text-[14px]"
          >
            Back
          </button>
          <button
            type="button"
            onClick={atEnd ? submit : goNext}
            disabled={pending}
            data-action={atEnd ? 'submit' : 'next'}
            className="bg-house-deep text-ink-inverse hover:bg-house h-12 flex-1 font-sans text-[14px] font-semibold disabled:opacity-60"
          >
            {atEnd ? (pending ? 'Sending' : 'Show my answer') : 'Next'}
          </button>
        </div>
      </div>

      <div className="border-rule text-ink-faint border-t px-5 py-3">
        <p className="text-[12px]">
          This is a first check, not legal advice. The real answer depends on your contract and your
          Incoterms.
        </p>
      </div>
    </div>
  );
}

function QuestionInput({
  screen,
  value,
  onChange,
  onAdvance,
}: {
  screen: Screen;
  value: AnswerValue;
  onChange: (value: AnswerValue) => void;
  onAdvance: () => void;
}) {
  const question = screen.question;

  switch (question.type) {
    case 'single_select':
      return (
        <div className="flex flex-col gap-2">
          {question.options.map((option) => {
            const selected = value === option.value;
            return (
              <button
                key={option.value}
                type="button"
                data-option={option.value}
                onClick={() => {
                  onChange(option.value);
                  // Choosing one of a set of exclusive options is the answer, so
                  // move on rather than making them press Next as well.
                  window.setTimeout(onAdvance, 90);
                }}
                className={`border-rule min-h-12 border px-4 py-3 text-left text-[15px] ${
                  selected ? 'bg-house-deep text-ink-inverse' : 'bg-paper hover:bg-paper-sunken'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      );

    case 'multi_select':
    case 'country_multi_select': {
      const selected = Array.isArray(value) ? value : [];
      return (
        <div className="flex flex-col gap-2">
          {question.options.map((option) => {
            const on = selected.includes(option.value);
            return (
              <button
                key={option.value}
                type="button"
                data-option={option.value}
                aria-pressed={on}
                onClick={() =>
                  onChange(
                    on
                      ? selected.filter((entry) => entry !== option.value)
                      : [...selected, option.value],
                  )
                }
                className={`border-rule flex min-h-12 items-center gap-3 border px-4 py-3 text-left text-[15px] ${
                  on ? 'bg-house-deep text-ink-inverse' : 'bg-paper hover:bg-paper-sunken'
                }`}
              >
                <span
                  aria-hidden
                  className={`inline-block size-4 shrink-0 border ${
                    on ? 'border-ink-inverse bg-ink-inverse' : 'border-rule'
                  }`}
                />
                {option.label}
              </button>
            );
          })}
        </div>
      );
    }

    case 'textarea':
      return (
        <textarea
          value={typeof value === 'string' ? value : ''}
          onChange={(event) => onChange(event.target.value)}
          rows={5}
          maxLength={question.maxLength ?? 4000}
          className="border-rule bg-paper focus:border-house w-full border px-3 py-2 text-[15px] outline-none"
        />
      );

    case 'text':
    case 'email':
    case 'tel':
      return (
        <input
          type={question.type}
          inputMode={question.type === 'tel' ? 'tel' : undefined}
          autoComplete={
            question.type === 'email' ? 'email' : question.type === 'tel' ? 'tel' : 'organization'
          }
          value={typeof value === 'string' ? value : ''}
          onChange={(event) => onChange(event.target.value)}
          maxLength={question.maxLength ?? 200}
          spellCheck={false}
          className="border-rule bg-paper focus:border-house h-12 w-full border px-3 text-[15px] outline-none"
        />
      );
  }
}
