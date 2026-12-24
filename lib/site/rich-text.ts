/** A block of plain text as the couple typed it: lines that start with "- ", "* " or "• " become a bulleted list, the rest stay paragraphs. */
export type TextBlock = { kind: "p"; text: string } | { kind: "ul"; items: string[] };

const BULLET = /^\s*[-*•]\s+(.*)$/;

export function textBlocks(input: string): TextBlock[] {
  const out: TextBlock[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) out.push({ kind: "p", text: para.join("\n") });
    para = [];
  };
  for (const line of (input ?? "").replace(/\r\n?/g, "\n").split("\n")) {
    const m = BULLET.exec(line);
    if (m && m[1].trim()) {
      flush();
      const last = out[out.length - 1];
      if (last?.kind === "ul") last.items.push(m[1].trim());
      else out.push({ kind: "ul", items: [m[1].trim()] });
    } else if (!line.trim()) {
      flush();
    } else {
      para.push(line);
    }
  }
  flush();
  return out;
}
