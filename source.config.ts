import { defineConfig } from 'fumadocs-mdx/config';
import { inkDark, inkLight } from './lib/code-theme';
import { qrdxScript } from './lib/script/grammar';

/** ```qrdx: QRDX Script in code blocks, printed as the chart's editor prints it. */
export default defineConfig({
  mdxOptions: {
    rehypeCodeOptions: {
      langs: ['ts', 'tsx', 'js', 'json', 'jsonc', 'bash', 'python', 'solidity', 'http', 'html', 'toml', qrdxScript],
      themes: { light: inkLight, dark: inkDark },
    },
  },
});
