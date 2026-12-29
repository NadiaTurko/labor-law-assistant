"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { Answer } from "@/lib/chat/answer";
import { MAX_QUESTION_LENGTH } from "@/lib/chat/limits";

type Reply = Pick<Answer, "refused" | "segments" | "sources">;
type Turn = { id: number; question: string; reply?: Reply; error?: string };

const EXAMPLES = [
  "Скільки днів відпустки мені належить?",
  "Світла немає, робота стоїть. Мені заплатять за цей час?",
  "Чи буде вихідний на День Незалежності?",
];

export function Chat() {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState("");
  const nextId = useRef(0);
  const lastTurn = useRef<HTMLElement>(null);
  const pending = turns.some((turn) => !turn.reply && !turn.error);

  useEffect(() => {
    // Фігурні дужки потрібні: у нових браузерах scrollIntoView повертає Promise, а React чекає функцію.
    lastTurn.current?.scrollIntoView({ block: "start" });
  }, [turns.length]);

  async function ask(text: string) {
    const trimmed = text.trim();
    if (!trimmed || pending) return;
    const id = nextId.current++;
    setTurns((all) => [...all, { id, question: trimmed }]);
    setQuestion("");

    let result: Pick<Turn, "reply" | "error">;
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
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
    <>
      <div className="flex flex-1 flex-col gap-10" aria-live="polite">
        {turns.length === 0 && (
          <ul className="flex flex-col items-start gap-2">
            {EXAMPLES.map((example) => (
              <li key={example}>
                <button
                  type="button"
                  onClick={() => void ask(example)}
                  className="rounded-lg border border-current/20 px-4 py-2 text-left hover:bg-current/5"
                >
                  {example}
                </button>
              </li>
            ))}
          </ul>
        )}
        {turns.map((turn, i) => (
          <article
            key={turn.id}
            ref={i === turns.length - 1 ? lastTurn : undefined}
            className="flex scroll-mt-6 flex-col gap-3 last:min-h-[70vh]"
          >
            <h2 className="text-lg font-semibold">{turn.question}</h2>
            {turn.reply && <ReplyView reply={turn.reply} />}
            {turn.error && <p role="alert" className="text-red-700 dark:text-red-400">{turn.error}</p>}
            {!turn.reply && !turn.error && <p className="opacity-70">Шукаю в законі…</p>}
          </article>
        ))}
      </div>

      <form onSubmit={submit} className="sticky bottom-0 flex gap-2 bg-background py-4">
        <input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          maxLength={MAX_QUESTION_LENGTH}
          aria-label="Ваше питання"
          placeholder="Запитайте про відпустку, звільнення, зарплату…"
          className="min-w-0 flex-1 rounded-lg border border-current/30 bg-transparent px-4 py-3"
        />
        <button
          type="submit"
          disabled={pending || !question.trim()}
          className="rounded-lg bg-foreground px-5 py-3 font-medium text-background disabled:opacity-40"
        >
          Запитати
        </button>
      </form>
    </>
  );
}

function ReplyView({ reply }: { reply: Reply }) {
  if (reply.refused) {
    return <p>У Кодексі законів про працю я не знайшов відповіді на це питання. Спробуйте запитати інакше.</p>;
  }
  return (
    <>
      <p className="leading-7 whitespace-pre-line">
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
                aria-label={`Джерело: ${reply.sources[source].label}`}
                className="ml-0.5 align-super text-xs underline"
              >
                [{source + 1}]
              </a>
            ))}
          </span>
        ))}
      </p>
      <ol className="flex flex-col gap-1 text-sm">
        {reply.sources.map((source, i) => (
          <li key={source.url}>
            [{i + 1}]{" "}
            <a href={source.url} target="_blank" rel="noreferrer" className="underline">
              {source.label}
            </a>
            . {source.title}
          </li>
        ))}
      </ol>
    </>
  );
}
