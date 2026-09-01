export default function Loading() {
  return (
    <main className="flex-1" aria-busy="true">
      <div className="page section">
        <span className="sr-only">Loading…</span>
        <div
          className="h-3 w-24 animate-pulse rounded-[2px]"
          style={{ background: 'var(--surface-sunken)' }}
        />
      </div>
    </main>
  );
}
