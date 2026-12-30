import Link from "next/link";
import type { ReactNode } from "react";

interface ShellProps {
  title: string;
  nav: { href: "/" | "/quality"; label: string };
  children: ReactNode;
}

/** Бічна панель і верхній рядок, спільні для чату та сторінки з замірами. */
export function Shell({ title, nav, children }: ShellProps) {
  return (
    <main className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/" aria-label="Право на праці — головна">
          <span className="brand__mark">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="M12 3v18M5 6h14M7 6l-4 7h8L7 6Zm10 0-4 7h8l-4-7ZM5 21h14" />
            </svg>
          </span>
          <span>
            <strong>Право на праці</strong>
            <small>Інтелектуальний помічник</small>
          </span>
        </Link>

        <div className="sidebar__intro">
          <span className="eyebrow">НАВЧАЛЬНИЙ RAG-ПРОЄКТ</span>
          <h2>Закон зрозумілою мовою</h2>
          <p>
            Семантичний пошук по текстах трудового законодавства України.
            Кожна відповідь має посилання на первинне джерело.
          </p>
        </div>

        <div className="pipeline">
          <div className="pipeline__label">ЯК ПРАЦЮЄ ПОШУК</div>
          <ol>
            <li><span>01</span><div><strong>Розуміємо запит</strong><small>Питання людською мовою</small></div></li>
            <li><span>02</span><div><strong>Шукаємо норму</strong><small>Пошук за змістом</small></div></li>
            <li><span>03</span><div><strong>Підтверджуємо джерелом</strong><small>Цитата зі статті закону</small></div></li>
          </ol>
        </div>

        <div className="sidebar__footer">
          <span className="disclaimer-icon">i</span>
          <p>
            Це навчальний асистент, а не юридична консультація.
            Для складних випадків звертайтеся до фахівця.
          </p>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar__project">
            <span className="topbar__dot" />
            <span>Трудове право України</span>
            <span className="topbar__divider">/</span>
            <strong>{title}</strong>
          </div>
          <div className="topbar__links">
            <Link className="topbar__nav" href={nav.href}>{nav.label}</Link>
            <a href="https://zakon.rada.gov.ua/laws/show/322-08" target="_blank" rel="noreferrer">
              Відкрити текст КЗпП
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M15 3h6v6M10 14 21 3M21 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h6" />
              </svg>
            </a>
          </div>
        </header>
        {children}
      </div>
    </main>
  );
}
