#!/usr/bin/env node
// Design-token drift checker for src/web. Dependency-free: runs inside `pnpm build` on production hosts.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const COLOR_PREFIX =
  '(?:bg|text|border(?:-[trblxyse])?|ring-offset|ring|outline|fill|stroke|divide|from|via|to|shadow|decoration|placeholder|caret|accent)';
const PALETTE = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';

const re = (body) => new RegExp(`^${body}$`);

/* Class-utility rules: each takes the bare utility (variants, !, negative sign and /opacity stripped). */
const UTILITY_RULES = [
  { id: 'white-black', test: re(`${COLOR_PREFIX}-(?:white|black)`) },
  { id: 'default-palette', test: re(`${COLOR_PREFIX}-(?:${PALETTE})-(?:50|[1-9]00|950)`) },
  {
    id: 'arbitrary-color-or-text',
    // ring-[3px] is a width, not a colour: shadcn's focus ring uses it.
    test: (u) => re(`${COLOR_PREFIX}-(?:\\[.+\\]|\\(.+\\))`).test(u) && !/^ring(?:-offset)?-\[\d+(?:\.\d+)?px\]$/.test(u),
  },
  { id: 'space-utility', test: /^space-[xy]-/ },
  {
    id: 'legacy-token',
    test: (u) =>
      /^bg-surface$/.test(u) ||
      /(?:^|-)capitol-[\w.-]+$/.test(u) ||
      /^text-text-[\w-]+$/.test(u) ||
      /^border(?:-[trblxyse])?-border-(?:light|lighter)$/.test(u) ||
      re(`${COLOR_PREFIX}-gold(?:-[\\w.-]+)?`).test(u) ||
      re(`${COLOR_PREFIX}-stone(?:-(?:light|muted))?`).test(u) ||
      re(`${COLOR_PREFIX}-slate-(?:judicial|light)`).test(u) ||
      re(`${COLOR_PREFIX}-status-[\\w-]+`).test(u) ||
      re(`${COLOR_PREFIX}-(?:danger|success)(?:-[\\w-]+)?`).test(u) ||
      re(`${COLOR_PREFIX}-light-[\\w-]+`).test(u),
  },
];

const matches = (rule, utility) => (typeof rule.test === 'function' ? rule.test(utility) : rule.test.test(utility));

const SPLIT = new Set([' ', '\t', '\n', '\r', '"', "'", '`', '{', '}', '(', ')', ',', ';', '<', '>', '$', '|', '&', '?']);

/* Split a class string into tokens, keeping [...] and -(...) groups intact. */
function tokenize(text) {
  const tokens = [];
  let start = -1;
  let bracket = 0;
  let paren = 0;
  const flush = (end) => {
    if (start >= 0) tokens.push({ text: text.slice(start, end), index: start });
    start = -1;
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (bracket > 0) {
      if (c === '[') bracket++;
      else if (c === ']') bracket--;
      else if (c === '\n') {
        bracket = 0;
        flush(i);
      }
      continue;
    }
    if (paren > 0) {
      if (c === '(') paren++;
      else if (c === ')') paren--;
      else if (c === '\n') {
        paren = 0;
        flush(i);
      }
      continue;
    }
    if (c === '(' && start >= 0 && text[i - 1] === '-') {
      paren = 1;
      continue;
    }
    if (SPLIT.has(c)) {
      flush(i);
      continue;
    }
    if (start < 0) start = i;
    if (c === '[') bracket = 1;
  }
  flush(text.length);
  return tokens;
}

/* Indexes of `chars` outside [...] and (...) groups. */
function topLevelIndexes(token, chars) {
  const out = [];
  let bracket = 0;
  let paren = 0;
  for (let i = 0; i < token.length; i++) {
    const c = token[i];
    if (c === '[') bracket++;
    else if (c === ']') bracket = Math.max(0, bracket - 1);
    else if (bracket === 0 && c === '(') paren++;
    else if (bracket === 0 && c === ')') paren = Math.max(0, paren - 1);
    else if (bracket === 0 && paren === 0 && chars.includes(c)) out.push(i);
  }
  return out;
}

function bareUtility(token) {
  const colons = topLevelIndexes(token, ':');
  let u = colons.length ? token.slice(colons[colons.length - 1] + 1) : token;
  u = u.replace(/^!/, '').replace(/!$/, '').replace(/^-/, '');
  const slash = topLevelIndexes(u, '/');
  return slash.length ? u.slice(0, slash[0]) : u;
}

export function checkUtilities(text, offset = 0) {
  const findings = [];
  for (const tok of tokenize(text)) {
    const utility = bareUtility(tok.text);
    for (const rule of UTILITY_RULES) {
      if (matches(rule, utility)) findings.push({ index: offset + tok.index, rule: rule.id, match: tok.text });
    }
  }
  return findings;
}

/* Colour functions: only with literal numeric/relative args, so hsl(var(--x)) token references pass. */
const COLOR_FN = /(?<![\w.$-])(?:rgba?|hsla?|oklch)\((?=\s*(?:[\d.]|from\b))/g;
const HEX = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g;

const ANCHOR_CONTEXT = new RegExp(
  [
    String.raw`(?:href|to|id|htmlFor|name|target|hash|anchor|src|action|selector|aria-[\w-]+|data-[\w-]+)\s*[=:]\s*\{?\s*$`,
    String.raw`(?:===?|!==?)\s*$`,
    String.raw`(?:getElementById|querySelector(?:All)?|startsWith|endsWith|includes|indexOf|scrollTo|replace|navigate|push)\(\s*$`,
  ].join('|'),
);

/* Mask comments with spaces (newlines kept so offsets stay valid) and record string literal ranges. */
function scanTs(text) {
  const chars = text.split('');
  const strings = [];
  let i = 0;
  const blank = (from, to) => {
    for (let k = from; k < to; k++) if (chars[k] !== '\n') chars[k] = ' ';
  };
  while (i < text.length) {
    const c = text[i];
    const n = text[i + 1];
    if (c === '/' && n === '/') {
      let end = text.indexOf('\n', i);
      if (end < 0) end = text.length;
      blank(i, end);
      i = end;
    } else if (c === '/' && n === '*') {
      let end = text.indexOf('*/', i + 2);
      end = end < 0 ? text.length : end + 2;
      blank(i, end);
      i = end;
    } else if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < text.length && text[j] !== c && (c === '`' || text[j] !== '\n')) j += text[j] === '\\' ? 2 : 1;
      strings.push({ start: i, contentStart: i + 1, end: j, quote: c });
      i = j + 1;
    } else i++;
  }
  return { masked: chars.join(''), strings };
}

function maskCssComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
}

function lineCol(text, index) {
  let line = 1;
  let last = -1;
  for (let i = text.indexOf('\n'); i >= 0 && i < index; i = text.indexOf('\n', i + 1)) {
    line++;
    last = i;
  }
  return { line, col: index - last };
}

function isHexColourInString(str, relIndex, hexLength, before) {
  const prefix = str.slice(0, relIndex);
  const tokenStart = Math.max(prefix.lastIndexOf(' '), prefix.lastIndexOf('\n')) + 1;
  const tokenHead = prefix.slice(tokenStart);
  const opens = (tokenHead.match(/\[/g) ?? []).length - (tokenHead.match(/\]/g) ?? []).length;
  const prev = prefix[prefix.length - 1];
  if (opens > 0) return prev !== undefined && '[_(,:'.includes(prev);
  if (/^\s*$/.test(prefix) && /^\s*$/.test(str.slice(relIndex + hexLength))) return !ANCHOR_CONTEXT.test(before);
  if (str.includes('://') || ANCHOR_CONTEXT.test(before)) return false;
  if (prev === undefined || !/[\s(,:]/.test(prev)) return false;
  const digits = hexLength - 1;
  const lead = prefix.trimEnd().slice(-1);
  return digits >= 6 || lead === '(' || lead === ',';
}

function rawColorInTs(masked, strings) {
  const out = [];
  for (const s of strings) {
    const content = masked.slice(s.contentStart, s.end);
    const before = masked.slice(Math.max(0, s.start - 60), s.start);
    for (const m of content.matchAll(HEX)) {
      if (isHexColourInString(content, m.index, m[0].length, before)) {
        out.push({ index: s.contentStart + m.index, rule: 'raw-color', match: m[0] });
      }
    }
  }
  for (const m of masked.matchAll(COLOR_FN)) out.push({ index: m.index, rule: 'raw-color', match: m[0] });
  return out;
}

function rawColorInCss(masked) {
  const out = [];
  const outsideUrl = (i) => {
    const open = masked.lastIndexOf('url(', i);
    return open < 0 || masked.indexOf(')', open) < i;
  };
  for (const m of masked.matchAll(HEX)) {
    if (!outsideUrl(m.index)) continue;
    const rest = masked.slice(m.index + m[0].length);
    const stop = rest.search(/[;{}]/);
    if (stop >= 0 && rest[stop] === '{') continue;
    const head = masked.slice(0, m.index);
    const segStart = Math.max(head.lastIndexOf(';'), head.lastIndexOf('{'), head.lastIndexOf('}')) + 1;
    if (!head.slice(segStart).includes(':')) continue;
    out.push({ index: m.index, rule: 'raw-color', match: m[0] });
  }
  for (const m of masked.matchAll(COLOR_FN)) out.push({ index: m.index, rule: 'raw-color', match: m[0] });
  return out;
}

export function checkSource(text, filePath = 'input.tsx') {
  const isCss = filePath.endsWith('.css');
  let raw;
  if (isCss) {
    const masked = maskCssComments(text);
    raw = rawColorInCss(masked);
    for (const m of masked.matchAll(/@apply\s+([^;}]*)/g)) {
      raw.push(...checkUtilities(m[1], m.index + m[0].length - m[1].length));
    }
  } else {
    const { masked, strings } = scanTs(text);
    raw = rawColorInTs(masked, strings);
    for (const s of strings) raw.push(...checkUtilities(masked.slice(s.contentStart, s.end), s.contentStart));
  }
  return raw
    .sort((a, b) => a.index - b.index || a.rule.localeCompare(b.rule))
    .map(({ index, rule, match }) => ({ ...lineCol(text, index), rule, match }));
}

const EXTENSIONS = new Set(['.ts', '.tsx', '.css']);

function walk(dir, out = []) {
  for (const name of readdirSync(dir).sort()) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (EXTENSIONS.has(path.extname(name)) && !name.endsWith('.d.ts')) out.push(full);
  }
  return out;
}

export function lintDirectory(dir, { exclude = ['styles/globals.css'] } = {}) {
  let files;
  try {
    files = walk(dir);
  } catch (err) {
    if (err.code === 'ENOENT') return { files: 0, findings: [] };
    throw err;
  }
  const skip = new Set(exclude.map((e) => path.resolve(dir, e)));
  files = files.filter((f) => !skip.has(path.resolve(f)));
  const findings = [];
  for (const file of files) {
    for (const f of checkSource(readFileSync(file, 'utf8'), file)) findings.push({ file, ...f });
  }
  return { files: files.length, findings };
}

export function main(argv = process.argv.slice(2), cwd = process.cwd()) {
  const dir = path.resolve(argv[0] ?? fileURLToPath(new URL('../src/web', import.meta.url)));
  const { files, findings } = lintDirectory(dir);
  for (const f of findings) console.log(`${path.relative(cwd, f.file)}:${f.line}:${f.col}  ${f.rule}  ${f.match}`);
  if (findings.length) {
    console.error(`lint:tokens: ${findings.length} finding(s) in ${files} file(s)`);
    return 1;
  }
  console.log(`lint:tokens: ${files} files, 0 findings`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main());
}
