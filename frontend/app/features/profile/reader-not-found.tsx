export function ReaderNotFound() {
  return (
    <section className="rounded-3xl border border-line bg-white p-6 shadow-card sm:p-8">
      <h1 className="text-3xl leading-tight tracking-tight">This reader doesn't exist</h1>
      <p className="mt-2 text-sm text-ink-700">
        The link may be wrong, or the reader may have deleted their account.
      </p>
    </section>
  );
}
