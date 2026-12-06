import type { ReactNode } from "react";

/** Render the small inline Markdown subset used by approved page copy. */
export function InlineCopy({ text }: { text: string }) {
  const nodes: ReactNode[] = [];
  const pattern = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let index = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    if (match[1] && match[2]) {
      nodes.push(<a href={match[2]} key={`link-${index++}`}>{match[1]}</a>);
    } else if (match[3]) {
      nodes.push(<strong key={`bold-${index++}`}>{match[3]}</strong>);
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return <>{nodes}</>;
}
