import Link from "next/link";
import type { ReactNode } from "react";
import { Scales } from "./scales";

const GITHUB_URL = "https://github.com/NadiaTurko";
const PORTFOLIO_URL = "https://nadiaturko.github.io/portfolio/";
const LAW_URL = "https://zakon.rada.gov.ua/laws/show/322-08";

interface ShellProps {
  nav: { href: "/" | "/quality"; label: string };
  children: ReactNode;
}

/** Верхній рядок, спільний для чату та сторінки з замірами. На телефоні посилання сховані в меню. */
export function Shell({ nav, children }: ShellProps) {
  const links = (
    <>
      <Link href={nav.href}>{nav.label}</Link>
      <a href={LAW_URL} target="_blank" rel="noreferrer">Текст КЗпП</a>
      <a href={GITHUB_URL} target="_blank" rel="noreferrer">GitHub</a>
      <a className="portfolio" href={PORTFOLIO_URL} target="_blank" rel="noreferrer">Портфоліо</a>
    </>
  );

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="topbar__inner">
          <Link className="brand" href="/">
            <span className="brand__avatar"><Scales /></span>
            <span>
              <strong>Право на праці</strong>
              <small>Навчальний асистент, не юрист</small>
            </span>
          </Link>
          <nav className="topbar__links" aria-label="Головне меню">{links}</nav>
          <button type="button" className="menu-button" popoverTarget="menu">Меню</button>
          <nav className="menu" id="menu" popover="auto" aria-label="Меню">{links}</nav>
        </div>
      </header>
      {children}
    </main>
  );
}
