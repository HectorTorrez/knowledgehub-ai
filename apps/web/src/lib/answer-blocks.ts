export type AnswerBlock =
  | { kind: 'text'; text: string }
  | { kind: 'table'; header: string[]; rows: string[][] };

const TABLE_ROW = /^\s*\|.*\|\s*$/;
const TABLE_DIVIDER = /^\s*\|(\s*:?-{3,}:?\s*\|)+\s*$/;

function cells(line: string): string[] {
  return line
    .trim()
    .slice(1, -1)
    .split('|')
    .map((cell) => cell.trim());
}

export function splitAnswerBlocks(text: string): AnswerBlock[] {
  const lines = text.split('\n');
  const blocks: AnswerBlock[] = [];
  let prose: string[] = [];

  const flushProse = () => {
    const joined = prose.join('\n').replace(/^\n+|\n+$/g, '');
    if (joined.length > 0) blocks.push({ kind: 'text', text: joined });
    prose = [];
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]!;
    const next = lines[index + 1] ?? '';

    if (!TABLE_ROW.test(line) || !TABLE_DIVIDER.test(next)) {
      prose.push(line);
      continue;
    }

    const rows: string[][] = [];
    let cursor = index + 2;
    while (cursor < lines.length && TABLE_ROW.test(lines[cursor]!)) {
      rows.push(cells(lines[cursor]!));
      cursor += 1;
    }

    flushProse();
    blocks.push({ kind: 'table', header: cells(line), rows });
    index = cursor - 1;
  }

  flushProse();
  return blocks;
}
