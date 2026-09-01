'use client';

export function FormErrorSummary({ errors }: { errors: Record<string, string> }) {
  const entries = Object.entries(errors);
  if (entries.length === 0) return null;

  return (
    <div
      role="alert"
      className="mb-8 border-l-2 px-4 py-3"
      style={{ borderColor: '#a8332a', background: 'var(--surface-sunken)' }}
    >
      <p className="t-small font-medium">Please fix the following:</p>
      <ul className="mt-2 flex flex-col gap-1">
        {entries.map(([field, message]) => (
          <li key={field} className="t-small" style={{ color: 'var(--text-muted)' }}>
            {message}
          </li>
        ))}
      </ul>
    </div>
  );
}
