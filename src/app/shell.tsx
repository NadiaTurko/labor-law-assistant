import Link from "next/link";
import type { ReactNode } from "react";

const PROFILE = { name: "NadiaTurko", url: "https://github.com/NadiaTurko" };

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
          Право<br />на праці
        </Link>
        <p className="sidebar__intro">
          Навчальний RAG-проєкт. Шукає за змістом у текстах трудового законодавства України
          і показує статтю, на яку спирається.
        </p>

        <ol className="pipeline">
          <li><strong>Розуміє запит</strong><span>Питання людською мовою</span></li>
          <li><strong>Шукає норму</strong><span>Пошук за змістом</span></li>
          <li><strong>Підтверджує джерелом</strong><span>Цитата зі статті закону</span></li>
        </ol>

        <p className="sidebar__footer">
          Це навчальний асистент, а не юридична консультація.
          Для складних випадків звертайтеся до фахівця.
        </p>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <strong className="topbar__title">{title}</strong>
          <Link className="topbar__brand" href="/">Право на праці</Link>
          <nav className="topbar__links" aria-label="Посилання">
            <Link href={nav.href}>{nav.label}</Link>
            <a className="topbar__law" href="https://zakon.rada.gov.ua/laws/show/322-08" target="_blank" rel="noreferrer">
              Текст КЗпП
            </a>
            <a
              className="profile"
              href={PROFILE.url}
              target="_blank"
              rel="noreferrer"
              aria-label={`${PROFILE.name} на GitHub`}
            >
              <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
              </svg>
              <span>{PROFILE.name}</span>
            </a>
          </nav>
        </header>
        {children}
      </div>
    </main>
  );
}
