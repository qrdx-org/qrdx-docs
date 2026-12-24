'use client';

import { useCallback, useEffect, useState } from 'react';
import { NetworkPicker, queryString, restRequest, useNetwork, type CallResult, type RestApi } from './network';
import { Answer, Badge, CopyButton, Frame, JsonView, RunButton, Status } from './ui';

/**
 * A GET against the node's REST API or trade.qrdx.org's, with editable query
 * parameters.
 *
 *   <RestPlayground path="/get_ticker" query={{ market: "…" }} />
 *   <RestPlayground api="trade" path="/markets" />
 */
export function RestPlayground({
  path,
  query = {},
  api = 'node',
  note,
  autoRun = false,
}: {
  path: string;
  query?: Record<string, string>;
  api?: RestApi;
  note?: string;
  autoRun?: boolean;
}) {
  const { network } = useNetwork();
  const [values, setValues] = useState<Record<string, string>>(query);
  const [res, setRes] = useState<CallResult | null>(null);
  const [running, setRunning] = useState(false);

  const run = useCallback(async () => {
    setRunning(true);
    setRes(await restRequest(network, api, path, values));
    setRunning(false);
  }, [network, api, path, values]);

  useEffect(() => {
    if (autoRun || res) void run();
  }, [network.node, network.trade, network.profiles]); // eslint-disable-line react-hooks/exhaustive-deps

  const base = api === 'trade' ? network.trade : api === 'profiles' ? network.profiles : network.node;
  const url = `${base}${path}${queryString(values)}`;
  const envelopeError = res && typeof res.body === 'object' && res.body && (res.body as { ok?: boolean }).ok === false ? (res.body as { error?: string }).error : null;

  return (
    <Frame
      badge={<Badge tone={api === 'node' ? 'bid' : 'warn'}>{api === 'node' ? 'GET' : api.toUpperCase()}</Badge>}
      title={path}
      right={
        <>
          <NetworkPicker />
          <CopyButton text={`curl -s '${url}'`} label="curl" />
          <RunButton running={running} onRun={run} />
        </>
      }
    >
      {Object.keys(values).length > 0 && (
        <div className="grid gap-x-4 gap-y-2 border-b px-4 py-3 sm:grid-cols-[auto_1fr]">
          {Object.keys(values).map((k) => (
            <label key={k} className="contents">
              <span className="self-center font-mono text-[12px] text-muted-foreground">{k}</span>
              <input
                value={values[k]}
                onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))}
                onKeyDown={(e) => e.key === 'Enter' && run()}
                spellCheck={false}
                className="field h-8 min-w-0 px-2.5 font-mono text-[12px] outline-none"
              />
            </label>
          ))}
        </div>
      )}
      <div className="truncate border-b px-4 py-2 font-mono text-[11px] text-muted-foreground" title={url}>
        {url}
      </div>
      {note && <p className="border-b px-4 py-2.5 text-[12.5px] leading-relaxed text-muted-foreground">{note}</p>}
      {res ? (
        <div className="rise-in">
          <Answer right={<Status ok={res.ok && !envelopeError} status={res.status} ms={res.ms} note={envelopeError ?? undefined} />}>Response</Answer>
          {res.error ? <p className="px-4 py-3 text-[12.5px] text-ask">{res.error}</p> : <JsonView value={res.body} />}
        </div>
      ) : (
        <p className="px-4 py-3 text-[12.5px] text-muted-foreground">Run sends this request from your browser.</p>
      )}
    </Frame>
  );
}
