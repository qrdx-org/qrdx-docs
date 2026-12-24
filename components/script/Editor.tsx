'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { complete, helpAt, indentAfter, shiftLines, stepsOver, toggleComment, type Edit, type Known, type Suggestion } from '@/lib/script/assist';
import { highlight, type Token } from '@/lib/script/highlight';
import { LIBRARIES } from '@/lib/script/library';
import { VARIABLES, type RunResult } from '@/lib/script/run';
import { pageOf } from '@/lib/script-pages';
import { cn } from '@/lib/cn';

export const INK: Record<Token['kind'], string> = {
  comment: 'text-muted-foreground/80 italic',
  string: 'text-muted-foreground',
  number: 'text-foreground/80',
  keyword: 'font-semibold text-foreground',
  function: 'text-foreground underline decoration-foreground/25 underline-offset-[3px]',
  series: 'text-foreground',
  plain: 'text-foreground/70',
};
const LINE = 19;
const PAD = 8;
const GUTTER = 40;
const SHOWN = 6;
const LETTER: Record<Suggestion['kind'], string> = { function: 'ƒ', own: 'ƒ', name: 'x', word: '·', option: ':', text: '"' };
export const KNOWN: Known = { libraries: LIBRARIES, markets: ['BTC', 'ETH', 'SOL', 'QRDX/USDC'] };

export function Tokens({ source }: { source: string }) {
  return highlight(source).map((t, i) => (
    <span key={i} className={INK[t.kind]}>
      {t.text}
    </span>
  ));
}

/**
 * The editor QRDX Trade has: a plain text area over its own printed copy, so typing, undo and selection
 * stay the browser's. What could come next shows under the caret; what the call being typed takes, along
 * the foot, with a link to its place in the reference.
 */
export function Editor({ source, onChange, result, height, label = 'Script', known = KNOWN }: { source: string; onChange: (s: string) => void; result: RunResult | null; height?: number; label?: string; known?: Known }) {
  const area = useRef<HTMLTextAreaElement>(null);
  const back = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const ruler = useRef<HTMLSpanElement>(null);
  // The text is this box's own while it is being typed, and follows the script when another opens.
  const [text, setText] = useState(source);
  const sent = useRef(source);
  const [caret, setCaret] = useState<number | null>(null);
  const [list, setList] = useState<{ from: number; list: Suggestion[]; k: number; moved: boolean; left: number; top: number } | null>(null);
  const typing = useRef(false);
  useEffect(() => {
    if (source === sent.current) return;
    sent.current = source;
    setText(source);
    setList(null);
    setCaret(null);
  }, [source]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const offer = (v: string, at: number, asked = false) => {
    const got = complete(v, at, known, asked);
    const [a, b] = [area.current, box.current];
    if (!got || !a || !b) return setList(null);
    const before = v.slice(0, got.from);
    const char = (ruler.current?.getBoundingClientRect().width ?? 72) / 10;
    const top = PAD + before.split('\n').length * LINE - a.scrollTop;
    const tall = Math.min(got.list.length, SHOWN) * 24 + 8;
    // Above the line where there is no room under it.
    const up = top + tall > b.clientHeight && top - LINE > tall;
    setList({ ...got, k: 0, moved: false, left: Math.max(4, Math.min(GUTTER + (before.length - before.lastIndexOf('\n') - 1) * char - a.scrollLeft - 26, b.clientWidth - 296)), top: up ? top - LINE - tall - 2 : Math.max(2, Math.min(top + 2, b.clientHeight - tall - 2)) });
  };
  const type = (v: string, at: number) => {
    typing.current = true;
    setText(v);
    setCaret(at);
    offer(v, at);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      sent.current = v;
      onChange(v);
    }, 250);
  };
  /** Through the browser's own editing, so it can be undone. */
  const apply = (e: Edit) => {
    const el = area.current!;
    el.focus();
    // Only what differs is replaced: undoing it then leaves no more than that selected.
    const old = el.value.slice(e.from, e.to);
    const least = Math.min(old.length, e.text.length);
    let [head, tail] = [0, 0];
    while (head < least && old[head] === e.text[head]) head++;
    while (tail < least - head && old[old.length - 1 - tail] === e.text[e.text.length - 1 - tail]) tail++;
    const put = e.text.slice(head, e.text.length - tail);
    if (put || head + tail < old.length) {
      el.setSelectionRange(e.from + head, e.to - tail);
      document.execCommand(put ? 'insertText' : 'delete', false, put);
    }
    el.setSelectionRange(...e.select);
    setCaret(e.select[1]);
  };
  const take = (s: Suggestion) => {
    if (!list) return;
    const end = list.from + s.insert.length - s.back;
    apply({ from: list.from, to: area.current!.selectionEnd, text: s.insert, select: [end, end] });
    // A library's name leads on to what is in it.
    if (s.insert.endsWith('.')) offer(area.current!.value, end);
    else setList(null);
  };

  const tokens = useMemo(() => highlight(text), [text]);
  const lines = text.split('\n').length;
  const stopped = result && !result.ok && text === sent.current ? result.error : null;
  const bad = stopped && !stopped.library ? stopped : null;
  const help = useMemo(() => (caret === null ? null : helpAt(text, Math.min(caret, text.length), known)), [text, caret, known]);
  const page = help && (help.builtIn || VARIABLES.some((v) => v.name === help.name && v.about === help.about)) ? pageOf(help.name) : undefined;
  const chosen = useRef<HTMLLIElement>(null);
  useLayoutEffect(() => {
    // Within the list only: the page stays where it is.
    const [li, ul] = [chosen.current, chosen.current?.parentElement];
    if (li && ul) ul.scrollTop = Math.min(li.offsetTop - 4, Math.max(ul.scrollTop, li.offsetTop + li.offsetHeight + 4 - ul.clientHeight));
  }, [list?.k]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={box} className="relative min-h-0 flex-1 overflow-hidden font-mono text-[12px]" style={{ lineHeight: `${LINE}px`, minHeight: height ?? Math.max(190, Math.min(440, lines * LINE + 26)) }}>
        <span ref={ruler} aria-hidden className="invisible absolute whitespace-pre">
          {'0'.repeat(10)}
        </span>
        <div ref={back} aria-hidden className="absolute inset-0 overflow-hidden">
          <div className="flex min-h-full w-max min-w-full py-2">
            <div className="sticky left-0 z-[1] w-10 shrink-0 select-none bg-card pr-2.5 text-right text-muted-foreground/50">
              {Array.from({ length: lines }, (_, i) => (
                <div key={i} className={cn(bad?.line === i + 1 && 'font-semibold text-ask')}>
                  {i + 1}
                </div>
              ))}
            </div>
            <pre className="relative flex-1 whitespace-pre pr-6 font-mono">
              {bad && <span className="absolute inset-x-0 bg-ask/10" style={{ top: (bad.line - 1) * LINE, height: LINE }} />}
              {tokens.map((t, i) => (
                <span key={i} className={cn('relative', INK[t.kind])}>
                  {t.text}
                </span>
              ))}
            </pre>
          </div>
        </div>
        <textarea
          ref={area}
          aria-label={label}
          aria-autocomplete="list"
          value={text}
          onChange={(e) => type(e.target.value, e.target.selectionEnd)}
          onSelect={(e) => {
            const at = e.currentTarget.selectionEnd;
            if (!typing.current && at !== caret) setList(null);
            typing.current = false;
            setCaret(at);
          }}
          onBlur={() => setList(null)}
          onScroll={(e) => {
            if (back.current) [back.current.scrollLeft, back.current.scrollTop] = [e.currentTarget.scrollLeft, e.currentTarget.scrollTop];
            if (!typing.current) setList(null);
          }}
          onKeyDown={(e) => {
            const el = e.currentTarget;
            const mod = e.metaKey || e.ctrlKey;
            const [from, to] = [el.selectionStart, el.selectionEnd];
            if (list && (e.key === 'ArrowDown' || e.key === 'ArrowUp') && !mod && !e.shiftKey) {
              e.preventDefault();
              const n = list.list.length;
              setList({ ...list, k: (list.k + (e.key === 'ArrowDown' ? 1 : n - 1)) % n, moved: true });
            } else if (list && ((e.key === 'Tab' && !e.shiftKey) || (e.key === 'Enter' && list.moved))) {
              e.preventDefault();
              take(list.list[list.k]);
            } else if (mod && e.key === ' ') {
              e.preventDefault();
              offer(text, to, true);
            } else if (mod && e.key === '/') {
              e.preventDefault();
              apply(toggleComment(text, from, to));
            } else if (from === to && stepsOver(text, from, e.key)) {
              e.preventDefault();
              el.setSelectionRange(from + 1, from + 1);
              setCaret(from + 1);
              setList(null);
            } else if (e.key === 'Tab') {
              e.preventDefault();
              if (e.shiftKey || from !== to) apply(shiftLines(text, from, to, e.shiftKey));
              else document.execCommand('insertText', false, '  ');
            } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              setList(null);
              const indent = indentAfter(el.value.slice(0, from).split('\n').pop() ?? '');
              if (indent) {
                e.preventDefault();
                document.execCommand('insertText', false, `\n${indent}`);
              }
            } else if (e.key === 'Escape') {
              if (list) setList(null);
              else el.blur();
            }
          }}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          wrap="off"
          className="absolute inset-0 h-full w-full resize-none overflow-auto whitespace-pre bg-transparent py-2 pl-10 pr-6 font-mono text-transparent caret-foreground outline-none selection:bg-foreground/20 selection:text-transparent"
          style={{ fontSize: 12, lineHeight: `${LINE}px` }}
        />
        {list && (
          <ul role="listbox" aria-label="What could come next" className="menu absolute z-10 m-0 w-72 max-w-[calc(100%-8px)] list-none overflow-y-auto p-1 font-sans" style={{ left: list.left, top: list.top, maxHeight: SHOWN * 24 + 8 }}>
            {list.list.map((s, i) => (
              <li
                key={`${s.kind}${s.label}`}
                ref={i === list.k ? chosen : undefined}
                role="option"
                aria-selected={i === list.k}
                // Before the text area loses its focus.
                onPointerDown={(e) => (e.preventDefault(), take(s))}
                className={cn('flex h-6 cursor-pointer items-center gap-2 rounded-md px-1.5 text-[11px]', i === list.k ? 'bg-foreground/[0.09]' : 'hover:bg-foreground/[0.05]')}
              >
                <span aria-hidden className={cn('w-3 shrink-0 text-center font-mono', s.kind === 'own' || s.kind === 'name' ? 'text-foreground' : 'text-muted-foreground')}>
                  {LETTER[s.kind]}
                </span>
                <span className="shrink-0 font-mono">{s.label}</span>
                <span className="min-w-0 truncate text-muted-foreground">{s.detail}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className={cn('flex min-h-8 items-start gap-2 border-t px-3 py-1.5 text-[11.5px] leading-[18px]', stopped ? 'bg-ask/[0.06]' : 'text-muted-foreground')} aria-live="polite">
        {stopped ? (
          <>
            <AlertCircle className="mt-[3px] h-3 w-3 shrink-0 text-ask" />
            <span>
              <b className="font-medium">{stopped.library ? `In the library “${stopped.library}”, line ${stopped.line}.` : `Line ${stopped.line}.`}</b> {stopped.message}
            </span>
          </>
        ) : help ? (
          <>
            <span className="min-w-0">
              <code className="font-mono">
                {help.parts.map((p, i) => (
                  <span key={i} className={p.on ? 'rounded bg-foreground px-1 text-background' : i === 0 ? 'text-foreground' : undefined}>
                    {p.text}
                  </span>
                ))}
              </code>
              <span className="ml-2">{help.about}</span>
            </span>
            {page && (
              <Link href={page} className="group ml-auto flex shrink-0 items-center gap-1 font-medium text-foreground/80 hover:text-foreground">
                More <ArrowRight className="h-3 w-3 transition-transform duration-500 ease-out-expo group-hover:translate-x-0.5" />
              </Link>
            )}
          </>
        ) : (
          <span>Edit it: the chart follows. Suggestions show as you type; Tab takes one.</span>
        )}
      </div>
    </div>
  );
}
