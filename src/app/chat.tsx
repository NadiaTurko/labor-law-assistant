"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { Answer } from "@/lib/chat/answer";
import { MAX_HISTORY, MAX_HISTORY_ANSWER_LENGTH, MAX_QUESTION_LENGTH } from "@/lib/chat/limits";
import { Scales } from "./scales";

type Reply = Pick<Answer, "refused" | "partial" | "segments" | "sources"> & {
  /** null, якщо відповідь не вдалося записати, тож і оцінити її не можна. */
  id: string | null;
  understoodAs: string | null;
};
type Turn = { id: number; question: string; reply?: Reply; error?: string };

const EXAMPLES = [
  {
    label: "Відпустка",
    question: "Скільки днів щорічної відпустки мені належить?",
  },
  {
    label: "Простій",
    question: "Світла немає, робота стоїть. Чи маю я отримати зарплату за цей час?",
  },
  {
    label: "Звільнення",
    question: "Коли мають віддати всі гроші після звільнення?",
  },
];

export function Chat() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState("");
  const nextId = useRef(0);
  const lastTurn = useRef<HTMLElement>(null);
  const pending = turns.some((turn) => !turn.reply && !turn.error);

  useEffect(() => {
    lastTurn.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [turns.length]);

  async function ask(text: string) {
    const trimmed = text.trim();
    if (!trimmed || pending) return;
    const id = nextId.current++;
    const history = turns.flatMap(({ question, reply }) =>
      reply
        ? [{
            question: reply.understoodAs ?? question,
            answer: reply.refused
              ? null
              : reply.segments.map((segment) => segment.text).join("").slice(0, MAX_HISTORY_ANSWER_LENGTH),
          }]
        : [],
    ).slice(-MAX_HISTORY);
    setTurns((all) => [...all, { id, question: trimmed }]);
    setQuestion("");

    let result: Pick<Turn, "reply" | "error">;
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed, history }),
      });
      const data = await response.json();
      result = response.ok ? { reply: data } : { error: data.error };
    } catch {
      result = { error: "Немає зв'язку із сервером. Спробуйте ще раз." };
    }
    setTurns((all) => all.map((turn) => (turn.id === id ? { ...turn, ...result } : turn)));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void ask(question);
  }

  return (
    <section className="chat-panel" aria-label="Чат із асистентом">
      <div className="conversation" aria-live="polite">
        {turns.length === 0 ? (
          <div className="welcome">
            <div className="welcome__hero">
              <div>
                <h1>На роботі ви теж маєте права</h1>
                <p className="welcome__copy">
                  Опишіть ситуацію своїми словами. Асистент знайде норму закону і покаже,
                  на яку статтю спирається відповідь.
                </p>
              </div>
              <Scales />
            </div>
            <div className="suggestions">
              {EXAMPLES.map((example) => (
                <button
                  type="button"
                  key={example.question}
                  onClick={() => void ask(example.question)}
                  className="suggestion"
                >
                  <strong>{example.label}</strong>
                  <span>{example.question}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          turns.map((turn, i) => (
            <article
              key={turn.id}
              ref={i === turns.length - 1 ? lastTurn : undefined}
              className="turn"
            >
              <h2 className="question">
                <span className="sr-only">Ваше питання: </span>
                {turn.question}
              </h2>
              <div className="answer-content">
                {turn.reply?.understoodAs && (
                  <p className="understood">Зрозумів питання так: {turn.reply.understoodAs}</p>
                )}
                {turn.reply && <ReplyView reply={turn.reply} />}
                {turn.reply?.id && <Feedback id={turn.reply.id} />}
                {turn.error && (
                  <p className="answer-error" role="alert">
                    <Icon name="alert" />
                    {turn.error}
                  </p>
                )}
                {!turn.reply && !turn.error && (
                  <div className="thinking">
                    <span />
                    <span />
                    <span />
                    Шукаю відповідну норму…
                  </div>
                )}
              </div>
            </article>
          ))
        )}
      </div>

      <form onSubmit={submit} className="composer">
        <div className="composer__field">
          <textarea
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void ask(question);
              }
            }}
            maxLength={MAX_QUESTION_LENGTH}
            rows={1}
            aria-label="Ваше питання"
            placeholder="Опишіть свою ситуацію"
          />
          <button
            type="submit"
            disabled={pending || !question.trim()}
            aria-label="Надіслати питання"
          >
            <Icon name="send" />
          </button>
        </div>
        <div className="composer__meta">
          <span>
            <span className="composer__disclaimer">Це не юридична консультація. </span>
            Відповідь може містити неточності. Перевіряйте за текстом закону.
            {" "}Питання й оцінки зберігаємо, щоб покращувати відповіді, тож не пишіть особистих даних.
          </span>
          {question && <span>{question.length}/{MAX_QUESTION_LENGTH}</span>}
        </div>
      </form>
    </section>
  );
}

function Feedback({ id }: { id: string }) {
  const [helpful, setHelpful] = useState<boolean | null>(null);
  const [status, setStatus] = useState("");

  async function rate(value: boolean) {
    const previous = helpful;
    setHelpful(value);
    setStatus("");
    const ok = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, helpful: value }),
    }).then((response) => response.ok, () => false);
    if (!ok) setHelpful(previous);
    setStatus(ok ? "Дякуємо!" : "Не вдалося зберегти оцінку. Спробуйте ще раз.");
  }

  return (
    <div className="feedback">
      <button type="button" aria-pressed={helpful === true} onClick={() => void rate(true)}>Корисно</button>
      <button type="button" aria-pressed={helpful === false} onClick={() => void rate(false)}>Не корисно</button>
      <span role="status">{status}</span>
    </div>
  );
}

function ReplyView({ reply }: { reply: Reply }) {
  if (reply.refused) {
    return (
      <div className="refusal">
        <strong>У законах, які я маю, немає достатньо підстав для відповіді.</strong>
        <p>Спробуйте сформулювати питання точніше або уточніть ситуацію.</p>
      </div>
    );
  }
  return (
    <div className="answer">
      {reply.partial && (
        <p className="understood">Прямої відповіді в законах, які я маю, немає. Ось найближче з того, що в них є.</p>
      )}
      <p className="answer-copy">
        {reply.segments.map((segment, i) => (
          <span key={i}>
            {segment.text}
            {segment.sources.map((source) => (
              <a
                key={source}
                href={reply.sources[source].url}
                target="_blank"
                rel="noreferrer"
                title={segment.quotes.join("\n\n")}
                aria-label={`Джерело: ${reply.sources[source].label}, ${reply.sources[source].lawTitle}`}
                className="citation"
              >
                {source + 1}
              </a>
            ))}
          </span>
        ))}
      </p>
      <div className="sources">
        <div className="sources__title">
          <strong>Джерела</strong>
        </div>
        <ol>
          {reply.sources.map((source, i) => (
            <li key={source.url}>
              <span>{i + 1}</span>
              <a href={source.url} target="_blank" rel="noreferrer">
                <strong>{source.label}</strong>
                <small>{source.title}</small>
                <small>{source.lawTitle}</small>
              </a>
              <Icon name="external" />
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function Icon({ name }: { name: string }) {
  const paths: Record<string, ReactNode> = {
    send: <><path d="m22 2-7 20-4-9-9-4 20-7Z" /><path d="M22 2 11 13" /></>,
    external: <><path d="M15 3h6v6M10 14 21 3M21 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h6" /></>,
    alert: <><circle cx="12" cy="12" r="10" /><path d="M12 8v5M12 16h.01" /></>,
  };
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}
