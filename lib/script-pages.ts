import { FUNCTIONS, GROUPS, VARIABLES, type Group } from './script/run';

/** Where each group of QRDX Script's functions is documented, under /docs/scripting/functions. */
const PAGES: Record<Group, string> = {
  Averages: 'averages',
  Trend: 'trend',
  Momentum: 'momentum',
  Range: 'range',
  Volume: 'volume',
  Statistics: 'statistics',
  Events: 'events',
  Patterns: 'patterns',
  Time: 'time',
  Data: 'data',
  Maths: 'maths',
  Text: 'text',
  Lists: 'lists',
  Drawing: 'drawing',
  Trading: 'trading',
};
export const FUNCTION_PAGES = '/docs/scripting/functions';
export const NAMES_PAGE = `${FUNCTION_PAGES}/names`;

/** The headings of that page, and which names stand under each. */
const NAMES: Record<string, string> = {
  'the-bar': 'open high low close volume hl2 hlc3 ohlc4',
  'where-and-when': 'bar_index last_bar interval time minute hour weekday day month year',
  'the-tested-trade': 'position position_size entry_price open_profit bars_held',
  'the-test-so-far': 'balance trade_count win_count last_result can_short',
};
const under = (name: string) => Object.keys(NAMES).find((h) => NAMES[h].split(' ').includes(name)) ?? 'a-number';
const AT = new Map<string, string>([...VARIABLES.map((v) => [v.name, `${NAMES_PAGE}#${under(v.name)}`] as const), ...FUNCTIONS.map((f) => [f.name, `${FUNCTION_PAGES}/${PAGES[f.group]}#${f.name}`] as const)]);
/** Where a function or a name is explained; its own heading on its group's page. */
export const pageOf = (name: string): string | undefined => AT.get(name);

/** Where a link into the reference from before it had a page for each group leads now. */
export function movedTo(hash: string): string | undefined {
  const id = decodeURIComponent(hash.replace(/^#/, ''));
  if (id === 'each-bar') return NAMES_PAGE;
  return AT.get(id) ?? (GROUPS.some((g) => PAGES[g] === id) ? `${FUNCTION_PAGES}/${id}` : undefined);
}
