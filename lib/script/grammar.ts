import { FUNCTIONS, VARIABLES } from './run';
import { KEYWORDS } from './lang';

/** QRDX Script for the docs' code blocks (Shiki). The names come from the language itself. */
const words = (list: string[]) => `\\b(${list.join('|')})\\b`;
export const qrdxScript = {
  name: 'qrdx',
  scopeName: 'source.qrdx',
  patterns: [
    { name: 'comment.line', match: '(//|#).*$' },
    { name: 'string.quoted', match: '"[^"\\n]*"|\'[^\'\\n]*\'' },
    { name: 'constant.numeric', match: '\\b\\d+(\\.\\d+)?([eE][+-]?\\d+)?\\b' },
    { name: 'keyword.control', match: words(KEYWORDS) },
    { name: 'entity.name.function', match: `${words(FUNCTIONS.map((f) => f.name))}(?=\\s*\\()` },
    { name: 'variable.language', match: words(VARIABLES.map((v) => v.name)) },
  ],
  repository: {},
};
