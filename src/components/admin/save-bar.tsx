'use client';

export function SaveBar({
  dirty,
  saving,
  status,
  onSave,
  onReset,
  saveLabel = 'Save Changes',
  extra,
}: {
  dirty: boolean;
  saving: boolean;
  status: { ok: boolean; message: string } | null;
  onSave: () => void;
  onReset?: () => void;
  saveLabel?: string;
  extra?: React.ReactNode;
}) {
  return (
    <div
      className="sticky bottom-0 z-30 -mx-[var(--gutter)] mt-12 border-t px-[var(--gutter)] py-4"
      style={{ background: 'var(--bg)', borderColor: 'var(--border)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p
          role="status"
          aria-live="polite"
          className="t-small min-h-[1.5rem] flex-1"
          style={{ color: status?.ok === false ? '#a8332a' : 'var(--text-muted)' }}
        >
          {status?.message ?? (dirty ? 'Unsaved changes.' : '')}
        </p>

        <div className="flex flex-wrap items-center gap-3">
          {extra}
          {onReset ? (
            <button
              type="button"
              className="btn btn-quiet"
              onClick={onReset}
              disabled={!dirty || saving}
            >
              Discard
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn-primary"
            onClick={onSave}
            disabled={saving || !dirty}
          >
            {saving ? 'Saving…' : saveLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
