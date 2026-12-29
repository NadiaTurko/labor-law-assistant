export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 px-6 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Асистент з трудового законодавства</h1>
      <p className="text-lg leading-8">
        Тут буде чат, який відповідає на питання про працю та посилається на конкретну статтю закону.
      </p>
      <p className="text-sm opacity-70">Це навчальний проєкт, а не юридична консультація.</p>
    </main>
  );
}
