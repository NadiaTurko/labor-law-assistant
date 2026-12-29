import { Chat } from "./chat";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-6 pt-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Асистент з трудового законодавства</h1>
        <p>Відповідає за Кодексом законів про працю України й показує статтю, на яку спирається.</p>
        <p className="text-sm opacity-70">Це навчальний проєкт, а не юридична консультація.</p>
      </header>
      <Chat />
    </main>
  );
}
