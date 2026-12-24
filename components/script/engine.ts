'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Bar } from '@/lib/chart/indicators';
import { run, type RunOptions, type RunResult } from '@/lib/script/run';

const LIMIT_MS = 4_000;

/**
 * Runs a script off the page's thread, as QRDX Trade does: typing settles, the newest job wins, and a
 * script that takes longer than 4 seconds is stopped with its worker.
 */
export function useRun(source: string, bars: Bar[] | null, opts: RunOptions): { result: RunResult | null; running: boolean } {
  const [out, setOut] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const worker = useRef<Worker | null>(null);
  const seq = useRef(0);
  const key = JSON.stringify(opts);
  const options = useMemo(() => opts, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    []
  );
  useEffect(() => {
    if (!bars?.length) return setOut(null);
    const id = ++seq.current;
    setRunning(true);
    let limit: ReturnType<typeof setTimeout> | undefined;
    const done = (r: RunResult) => {
      clearTimeout(limit);
      if (id !== seq.current) return;
      setRunning(false);
      setOut(r);
    };
    const start = setTimeout(() => {
      try {
        worker.current ??= new Worker(new URL('../../lib/script/worker.ts', import.meta.url));
      } catch {
        return done(run(source, bars, options));
      }
      const w = worker.current;
      w.onmessage = (e: MessageEvent<{ id: number; result: RunResult }>) => e.data.id === id && done(e.data.result);
      w.onerror = () => {
        w.terminate();
        worker.current = null;
        done(run(source, bars, options));
      };
      limit = setTimeout(() => {
        w.terminate();
        worker.current = null;
        done({ ...run('plot(close)', []), ok: false, error: { message: 'This script took longer than 4 seconds, so it was stopped.', line: 1 } });
      }, LIMIT_MS);
      w.postMessage({ id, source, bars, opts: options });
    }, 60);
    return () => {
      clearTimeout(start);
      clearTimeout(limit);
    };
  }, [source, bars, options]);
  return { result: out, running };
}
