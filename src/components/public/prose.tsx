/**
 * Renders admin-authored body copy as paragraphs.
 *
 * Deliberately not an HTML renderer: the text is split on blank lines and
 * emitted as React text nodes, so nothing an editor types can inject markup.
 */
export function Prose({
  text,
  className = '',
}: {
  text: string | null | undefined;
  className?: string;
}) {
  if (!text?.trim()) return null;

  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className={`prose-body ${className}`}>
      {paragraphs.map((paragraph, index) => (
        <p key={index}>
          {paragraph.split('\n').map((line, lineIndex, lines) => (
            <span key={lineIndex}>
              {line}
              {lineIndex < lines.length - 1 ? <br /> : null}
            </span>
          ))}
        </p>
      ))}
    </div>
  );
}
