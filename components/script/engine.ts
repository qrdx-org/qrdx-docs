'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Bar } from '@/lib/chart/indicators';
import { run, type Feed, type RunOptions, type RunResult } from '@/lib/script/run';
import type { Tried } from '@/lib/script/sweep';
import type { Answer, Job } from '@/lib/script/worker';

const LIMIT_MS = 4_000;
/** A page can hold twenty scripts: a worker with nothing to do is let go. */
const IDLE_MS = 5_000;
/** Trying a range of a setting is up to 25 runs. */
const TRY_MS = 12_000;
const NO_FEEDS: Record<string, Feed> = {};
const start = () => new Worker(new URL('../../lib/script/worker.ts', import.meta.url));

export type TryValues = (name: string, values: Tried['value'][]) => Promise<Tried[] | null>;

/**
 * Runs a script off the page's thread, as QRDX Trade does: typing settles, the newest job wins, and a
 * script that takes longer than 4 seconds is stopped with its worker.
 */
export function useRun(source: string, bars: Bar[] | null, opts: RunOptions, feeds: Record<string, Feed> = NO_FEEDS): { result: RunResult | null; running: boolean; tryValues: TryValues } {
  const [out, setOut] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const worker = useRef<Worker | null>(null);
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const seq = useRef(0);
  const key = JSON.stringify(opts);
  const options = useMemo(() => ({ ...opts, feeds }), [key, feeds]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(
    () => () => {
      clearTimeout(idle.current);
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
      clearTimeout(idle.current);
      idle.current = setTimeout(() => {
        worker.current?.terminate();
        worker.current = null;
      }, IDLE_MS);
    };
    const wait = setTimeout(() => {
      clearTimeout(idle.current);
      try {
        worker.current ??= start();
      } catch {
        return done(run(source, bars, options));
      }
      const w = worker.current;
      w.onmessage = (e: MessageEvent<Answer>) => e.data.id === id && 'result' in e.data && done(e.data.result);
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
      w.postMessage({ id, source, bars, opts: options } satisfies Job);
    }, 60);
    return () => {
      clearTimeout(wait);
      clearTimeout(limit);
    };
  }, [source, bars, options]);

  /** The same test at each value of a setting, on a thread of its own. */
  const tryValues = useCallback<TryValues>(
    (name, values) =>
      new Promise((ok) => {
        if (!bars?.length) return ok(null);
        let w: Worker;
        try {
          w = start();
        } catch {
          return ok(null);
        }
        const end = (t: Tried[] | null) => {
          clearTimeout(limit);
          w.terminate();
          ok(t);
        };
        const limit = setTimeout(() => end(null), TRY_MS);
        w.onmessage = (e: MessageEvent<Answer>) => end('tried' in e.data ? e.data.tried : null);
        w.onerror = () => end(null);
        w.postMessage({ id: 0, source, bars, opts: options, tries: { name, values } } satisfies Job);
      }),
    [source, bars, options]
  );
  return { result: out, running, tryValues };
}
