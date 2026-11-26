/** Parses Jupyter notebooks and renders their markdown cells at build time. */
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeKatex from 'rehype-katex';
import rehypeStringify from 'rehype-stringify';

const markdown = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkMath)
  .use(remarkRehype, { allowDangerousHtml: true })
  .use(rehypeKatex)
  .use(rehypeStringify, { allowDangerousHtml: true });

// Jupyter shows $$...$$ as a centered display equation even on one line,
// so give each one its own lines before parsing.
const jupyterMath = (src: string) => src.replace(/\$\$([\s\S]+?)\$\$/g, (_, m) => `\n$$\n${m.trim()}\n$$\n`);

export const renderMarkdown = (src: string) => String(markdown.processSync(jupyterMath(src)));

type Text = string | string[];
const text = (t: Text | undefined) => (Array.isArray(t) ? t.join('') : (t ?? ''));
const stripAnsi = (s: string) => s.replace(/\u001b\[[0-9;]*[A-Za-z]/g, '');

export type Output =
  | { kind: 'stream'; name: string; text: string }
  | { kind: 'image'; src: string }
  | { kind: 'svg'; svg: string }
  | { kind: 'html'; html: string }
  | { kind: 'markdown'; html: string }
  | { kind: 'text'; text: string }
  | { kind: 'error'; text: string };

export type Cell =
  | { kind: 'markdown'; html: string }
  | { kind: 'code'; source: string; count: number | null; outputs: Output[] };

interface RawOutput {
  output_type: string;
  name?: string;
  text?: Text;
  data?: Record<string, Text>;
  execution_count?: number | null;
  ename?: string;
  evalue?: string;
  traceback?: string[];
}

function parseOutput(o: RawOutput): Output | null {
  if (o.output_type === 'stream') return { kind: 'stream', name: o.name ?? 'stdout', text: stripAnsi(text(o.text)) };
  if (o.output_type === 'error') {
    return { kind: 'error', text: stripAnsi(o.traceback?.join('\n') || `${o.ename}: ${o.evalue}`) };
  }
  const d = o.data ?? {};
  // Richest format first.
  if (d['image/svg+xml']) return { kind: 'svg', svg: text(d['image/svg+xml']) };
  for (const type of ['image/png', 'image/jpeg', 'image/gif']) {
    if (d[type]) return { kind: 'image', src: `data:${type};base64,${text(d[type]).replace(/\s/g, '')}` };
  }
  if (d['text/html']) return { kind: 'html', html: text(d['text/html']) };
  if (d['text/markdown']) return { kind: 'markdown', html: renderMarkdown(text(d['text/markdown'])) };
  if (d['text/latex']) return { kind: 'markdown', html: renderMarkdown(text(d['text/latex'])) };
  if (d['text/plain']) return { kind: 'text', text: stripAnsi(text(d['text/plain'])) };
  return null;
}

export function parseNotebook(raw: string, file: string) {
  let nb: {
    cells?: { cell_type: string; source: Text; execution_count?: number | null; outputs?: RawOutput[] }[];
    metadata?: { kernelspec?: { language?: string }; language_info?: { name?: string } };
  };
  try {
    nb = JSON.parse(raw);
  } catch {
    throw new Error(`${file} isn't valid notebook JSON.`);
  }
  const language = nb.metadata?.language_info?.name ?? nb.metadata?.kernelspec?.language ?? 'python';
  const cells: Cell[] = (nb.cells ?? [])
    .filter((c) => c.cell_type === 'markdown' || c.cell_type === 'code')
    .map((c) =>
      c.cell_type === 'markdown'
        ? { kind: 'markdown', html: renderMarkdown(text(c.source)) }
        : {
            kind: 'code',
            source: text(c.source),
            count: c.execution_count ?? null,
            outputs: (c.outputs ?? []).map(parseOutput).filter((o): o is Output => o !== null),
          },
    );
  return { language, cells };
}
