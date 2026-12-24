'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { highlight, type Token } from '@/lib/script/highlight';
import { FUNCTIONS, VARIABLES, type RunResult } from '@/lib/script/run';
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
const HELP = new Map<string, { sig: string; about: string }>([...FUNCTIONS.map((f) => [f.name, f] as const), ...VARIABLES.map((v) => [v.name, { sig: v.name, about: v.about }] as const)]);

export function Tokens({ source }: { source: string }) {
  return highlight(source).map((t, i) => (
    <span key={i} className={INK[t.kind]}>
      {t.text}
    </span>
  ));
}

/**
 * The editor QRDX Trade has: a plain text area over its own printed copy, so typing, undo and selection
 * stay the browser's. The bar under it names whatever the caret is on.
 */
export function Editor({ source, onChange, result, height, label = 'Script' }: { source: string; onChange: (s: string) => void; result: RunResult | null; height?: number; label?: string }) {
  const back = useRef<HTMLDivElement>(null);
  // The text is this box's own while it is being typed, and follows the script when another opens.
  const [text, setText] = useState(source);
  const sent = useRef(source);
  useEffect(() => {
    if (source === sent.current) return;
    sent.current = source;
    setText(source);
  }, [source]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const type = (v: string) => {
    setText(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      sent.current = v;
      onChange(v);
    }, 250);
  };
  const [word, setWord] = useState<string | null>(null);
  const look = (el: HTMLTextAreaElement) => {
    const i = el.selectionStart;
    const before = /[A-Za-z_]\w*$/.exec(el.value.slice(0, i))?.[0] ?? '';
    const after = /^\w*/.exec(el.value.slice(i))![0];
    // Inside a call's brackets, the call it belongs to.
    let depth = 0;
    let call = '';
    for (let k = i - 1; k >= 0 && el.value[k] !== '\n' && !call; k--) {
      if (el.value[k] === ')') depth++;
      else if (el.value[k] === '(' && depth-- === 0) call = /[A-Za-z_]\w*$/.exec(el.value.slice(0, k))?.[0] ?? '';
    }
    setWord(HELP.has(before + after) ? before + after : HELP.has(call) ? call : null);
  };
  const tokens = useMemo(() => highlight(text), [text]);
  const lines = text.split('\n').length;
  const bad = result && !result.ok && text === sent.current ? result.error : null;
  const help = word ? HELP.get(word) : null;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-0 flex-1 overflow-hidden font-mono text-[12px]" style={{ lineHeight: `${LINE}px`, minHeight: height ?? Math.min(440, lines * LINE + 18) }}>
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
          aria-label={label}
          value={text}
          onChange={(e) => type(e.target.value)}
          onSelect={(e) => look(e.currentTarget)}
          onBlur={() => setWord(null)}
          onScroll={(e) => {
            if (back.current) [back.current.scrollLeft, back.current.scrollTop] = [e.currentTarget.scrollLeft, e.currentTarget.scrollTop];
          }}
          onKeyDown={(e) => {
            const el = e.currentTarget;
            if (e.key === 'Tab' && !e.shiftKey) {
              e.preventDefault();
              document.execCommand('insertText', false, '  ');
            } else if (e.key === 'Enter') {
              // Keep the indent, and step in after a line that opens a block.
              const l = el.value.slice(0, el.selectionStart).split('\n').pop() ?? '';
              const indent = /^\s*/.exec(l)![0] + (/^\s*(if|else|for)\b/.test(l) ? '  ' : '');
              if (indent) {
                e.preventDefault();
                document.execCommand('insertText', false, `\n${indent}`);
              }
            } else if (e.key === 'Escape') el.blur();
          }}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          wrap="off"
          className="absolute inset-0 h-full w-full resize-none overflow-auto whitespace-pre bg-transparent py-2 pl-10 pr-6 font-mono text-transparent caret-foreground outline-none selection:bg-foreground/20 selection:text-transparent"
          style={{ fontSize: 12, lineHeight: `${LINE}px` }}
        />
      </div>
      <div className={cn('flex min-h-8 items-start gap-2 border-t px-3 py-1.5 text-[11.5px] leading-[18px]', bad ? 'bg-ask/[0.06]' : 'text-muted-foreground')} aria-live="polite">
        {bad ? (
          <>
            <AlertCircle className="mt-[3px] h-3 w-3 shrink-0 text-ask" />
            <span>
              <b className="font-medium">Line {bad.line}.</b> {bad.message}
            </span>
          </>
        ) : help ? (
          <span key={word} className="swap-in">
            <code className="font-mono text-foreground">{help.sig}</code>
            <span className="ml-2">{help.about}</span>
          </span>
        ) : (
          <span>Edit it: the chart follows. Put the caret on a function to see what it takes.</span>
        )}
      </div>
    </div>
  );
}
