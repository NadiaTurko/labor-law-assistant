"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import type { Answer } from "@/lib/chat/answer";
import { MAX_HISTORY, MAX_HISTORY_ANSWER_LENGTH, MAX_QUESTION_LENGTH } from "@/lib/chat/limits";
import { Scales } from "./scales";

type ChatReply = Pick<Answer, "refused" | "partial" | "segments" | "sources"> & {
  /** null, якщо відповідь не вдалося записати, тож і оцінити її не можна. */
  id: string | null;
  understoodAs: string | null;
};
type Turn = { id: number; question: string; reply?: ChatReply; error?: string };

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

/** Плавно міняє екран, якщо браузер це вміє і людина не просила менше руху. Завершується, коли зміну застосовано. */
async function withTransition(update: () => void) {
  if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    update();
    return;
  }
  await document.startViewTransition(() => flushSync(update)).updateCallbackDone;
}

export function Chat() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState("");
  const nextId = useRef(0);
  const lastTurn = useRef<HTMLElement>(null);
  /** Захищає від подвійного кліку, поки React ще не показав, що питання надіслано. */
  const busy = useRef(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const pending = turns.some((turn) => !turn.reply && !turn.error);

  useEffect(() => {
    lastTurn.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [turns.length]);

  /** card — натиснутий приклад: він перетворюється на бульбашку з питанням. */
  async function ask(text: string, card?: HTMLElement) {
    const trimmed = text.trim();
    if (!trimmed || busy.current) return;
    busy.current = true;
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
    const addTurn = () => {
      setTurns((all) => [...all, { id, question: trimmed }]);
      setQuestion("");
    };
    if (card) {
      card.classList.add("morph");
      // Без очікування швидка відповідь прийшла б раніше, ніж з'явиться питання, і загубилася б.
      await withTransition(addTurn);
    } else {
      addTurn();
    }
    // На телефоні фокус відкрив би клавіатуру поверх відповіді.
    if (matchMedia("(pointer: fine)").matches) input.current?.focus();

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
    busy.current = false;
  }

  function restart() {
    void withTransition(() => setTurns([]));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void ask(question);
  }

  return (
    <section className="chat-panel" aria-label="Чат із асистентом">
      <div className="conversation" aria-live="polite">
        <div className="welcome">
          <div className="bubble">
            <h1>Що сталося на роботі?</h1>
            <p>
              Опишіть ситуацію своїми словами. Я знайду норму закону і покажу,
              на яку статтю спирається відповідь.
            </p>
          </div>
          {turns.length === 0 && <Scales />}
          {turns.length === 0 && (
            <div className="suggestions" role="group" aria-label="Приклади питань">
              {EXAMPLES.map((example) => (
                <button type="button" key={example.question} onClick={(event) => void ask(example.question, event.currentTarget)}>
                  <strong>{example.label}</strong>
                  <span>{example.question}</span>
                  <Icon name="arrow" />
                </button>
              ))}
            </div>
          )}
          {turns.length === 0 && (
            <aside className="how">
              <h2>Як це працює</h2>
              <ol>
                <li>Розумію питання, поставлене звичайною мовою.</li>
                <li>Шукаю за змістом у текстах трудового законодавства України.</li>
                <li>Відповідаю й показую статтю, з якої це взято.</li>
              </ol>
            </aside>
          )}
        </div>
        {turns.map((turn, i) => (
          <article
            key={turn.id}
            ref={i === turns.length - 1 ? lastTurn : undefined}
            className="turn"
          >
            <h2 className={i === 0 ? "question question--first" : "question"}>
              <span className="sr-only">Ваше питання: </span>
              {turn.question}
            </h2>
            {turn.reply && <Reply reply={turn.reply} />}
            {turn.error && (
              <div className="bubble">
                <p className="answer-error" role="alert">
                  <Icon name="alert" />
                  {turn.error}
                </p>
                {i === turns.length - 1 && (
                  <button type="button" className="retry" onClick={() => void ask(turn.question)}>
                    Спробувати ще раз
                  </button>
                )}
              </div>
            )}
            {!turn.reply && !turn.error && (
              <div className="bubble thinking">
                <span className="thinking__dots" aria-hidden="true"><i /><i /><i /></span>
                <span>
                  Шукаю норму й готую відповідь
                  <small>Зазвичай це до 10 секунд</small>
                </span>
              </div>
            )}
            {i === turns.length - 1 && !pending && (
              <button type="button" className="restart" onClick={restart}>Нова розмова</button>
            )}
          </article>
        ))}
      </div>

      <form onSubmit={submit} className="composer">
        <div className="composer__field">
          <textarea
            ref={input}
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
          <p>
            Це не юридична консультація, звіряйтеся з текстом закону.
            Питання й оцінки зберігаємо, тож не пишіть особистих даних.
          </p>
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

/** Відповідь і її джерела. Номер у тексті й джерело під цим номером підсвічуються разом. */
function Reply({ reply }: { reply: ChatReply }) {
  const [active, setActive] = useState<number | null>(null);

  return (
    <>
      <div className="bubble">
        {reply.understoodAs && <p className="understood">Зрозумів питання так: {reply.understoodAs}</p>}
        {reply.refused ? (
          <div className="refusal">
            <strong>У законах, які я маю, немає достатньо підстав для відповіді.</strong>
            <p>Спробуйте сформулювати питання точніше або уточніть ситуацію.</p>
          </div>
        ) : (
          <>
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
                      className={active === source ? "citation citation--active" : "citation"}
                      onMouseEnter={() => setActive(source)}
                      onMouseLeave={() => setActive(null)}
                      onFocus={() => setActive(source)}
                      onBlur={() => setActive(null)}
                    >
                      {source + 1}
                    </a>
                  ))}
                </span>
              ))}
            </p>
          </>
        )}
      </div>

      {!reply.refused && reply.sources.length > 0 && (
        <div className="sources" role="group" aria-label="Джерела відповіді">
          <strong className="sources__title">Джерела</strong>
          <ol>
            {reply.sources.map((source, i) => (
              <li key={source.url}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className={active === i ? "source source--active" : "source"}
                  onMouseEnter={() => setActive(i)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                >
                  <span className="source__number">{i + 1}</span>
                  <span>
                    <strong>{source.label}</strong>
                    <small>{source.title}</small>
                    <small>{source.lawTitle}</small>
                  </span>
                  <Icon name="external" />
                </a>
              </li>
            ))}
          </ol>
        </div>
      )}

      {reply.id && <Feedback id={reply.id} />}
    </>
  );
}

function Icon({ name }: { name: string }) {
  const paths: Record<string, ReactNode> = {
    arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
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
