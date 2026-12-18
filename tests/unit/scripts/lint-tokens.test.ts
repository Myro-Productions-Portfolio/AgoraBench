import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { checkSource, lintDirectory } from '../../../scripts/lint-tokens.mjs';

const SCRIPT = path.resolve(__dirname, '../../../scripts/lint-tokens.mjs');

const cls = (value: string) => `export const c = '${value}';`;
const rulesOf = (src: string, file = 'a.tsx') => checkSource(src, file).map((f) => f.rule);
const matchesOf = (src: string, file = 'a.tsx') => checkSource(src, file).map((f) => f.match);

describe('raw-color', () => {
  it.each([
    [`<div className="bg-[#123456]" />`, '#123456'],
    [`<div className="bg-[#fff]/50" />`, '#fff'],
    [`<div className="shadow-[0_0_0_1px_#ffffff80]" />`, '#ffffff80'],
    [`<div className="[color:#abcd]" />`, '#abcd'],
    [`const s = { color: '#fff' };`, '#fff'],
    [`const s = { color: "#a1b2c3" };`, '#a1b2c3'],
    [`<path fill="#000" />`, '#000'],
    [`const s = { border: '1px solid #e0e0e0' };`, '#e0e0e0'],
    [`const s = { background: 'linear-gradient(#fff, #000)' };`, '#000'],
    [`const s = { color: '#add' };`, '#add'],
  ])('flags %s', (src, hex) => {
    expect(matchesOf(src)).toContain(hex);
    expect(rulesOf(src)).toContain('raw-color');
  });

  it.each([
    `const s = { color: 'rgb(0, 0, 0)' };`,
    `const s = { color: 'rgba(0,0,0,.5)' };`,
    `const s = { color: 'hsl(210 40% 98%)' };`,
    `const s = { color: 'hsla(210, 40%, 98%, 0.5)' };`,
    `const s = { color: 'oklch(0.5 0.1 200)' };`,
    `<div className="bg-[rgb(0,0,0)]" />`,
  ])('flags colour function in %s', (src) => {
    expect(rulesOf(src)).toContain('raw-color');
  });

  it.each([
    `<a href="#main">Skip</a>`,
    `<a href="#add">Add</a>`,
    `<a href="#fff">x</a>`,
    `<a href={'#add'}>x</a>`,
    `<Link to="#bad" />`,
    `<section id="#cafe" />`,
    `const el = document.querySelector('#add');`,
    `const el = document.getElementById('#fade');`,
    `if (location.hash === '#add') go();`,
    `<div className="[&[href='#add']]:underline" />`,
    `const url = 'https://example.com/#abcdef';`,
    `// color: '#fff' in a comment`,
    `/* #ffffff */`,
    `const s = 'see #add for details';`,
    `const t = \`#\${id}\`;`,
    `const s = { color: 'hsl(var(--primary))' };`,
    `const s = { color: 'rgb(var(--x) / 50%)' };`,
    `const x = '#';`,
  ])('passes %s', (src) => {
    expect(rulesOf(src)).not.toContain('raw-color');
  });

  it('flags CSS declarations but not selectors, comments or url()', () => {
    const css = [
      '/* #fff */',
      '#add { margin: 0 }',
      'a:hover #bad { margin: 0 }',
      '.x { color: #fff; background: rgb(0 0 0 / 50%); border: 1px solid #aabbcc }',
      '.y { background: url(#fade); }',
    ].join('\n');
    const found = checkSource(css, 'a.css');
    expect(found.map((f) => f.match).sort()).toEqual(['#aabbcc', '#fff', 'rgb('].sort());
    expect(found.every((f) => f.rule === 'raw-color')).toBe(true);
    expect(found.every((f) => f.line === 4)).toBe(true);
  });

  it('passes CSS using only tokens', () => {
    expect(checkSource('.x { color: var(--foreground); background: hsl(var(--x)); }', 'a.css')).toEqual([]);
  });
});

describe('white-black', () => {
  it.each(['bg-white/5', 'text-white', 'border-black/20', 'hover:bg-white', 'md:!text-black', 'border-t-white', 'ring-offset-black'])(
    'flags %s',
    (c) => expect(rulesOf(cls(c))).toContain('white-black'),
  );
  it.each(['bg-background/80', 'text-foreground', 'border-whitespace', 'shadow-black-ish', 'bg-whitesmoke'])('passes %s', (c) =>
    expect(rulesOf(cls(c))).not.toContain('white-black'),
  );
});

describe('default-palette', () => {
  it.each([
    'bg-slate-900',
    'text-gray-500',
    'border-red-500/30',
    'border-x-blue-100',
    'ring-offset-zinc-50',
    'from-pink-950',
    'hover:dark:bg-emerald-600',
    'divide-lime-300',
    'decoration-sky-400',
    'placeholder-rose-200',
    'bg-stone-100',
  ])('flags %s', (c) => expect(rulesOf(cls(c))).toContain('default-palette'));
  it.each(['bg-primary', 'text-muted-foreground', 'border-border', 'bg-red-5000', 'bg-red', 'bg-slate-150', 'size-4', 'bg-reddish-500'])(
    'passes %s',
    (c) => expect(rulesOf(cls(c))).not.toContain('default-palette'),
  );
});

describe('arbitrary-color-or-text', () => {
  it.each([
    'text-[13px]',
    'bg-[var(--x)]',
    'border-[#123]',
    'hover:text-[length:var(--s)]',
    'bg-(--surface)',
    'border-t-[1px]',
    'fill-[currentColor]',
    'ring-[#fff]',
    'ring-[var(--x)]',
    'ring-[3px_red]',
    'ring-offset-[color:red]',
    'outline-[3px]',
  ])('flags %s', (c) => expect(rulesOf(cls(c))).toContain('arbitrary-color-or-text'));
  it.each([
    'w-(--anchor-width)',
    'w-[--anchor-width]',
    'max-h-[calc(100vh-4rem)]',
    'data-[state=open]:bg-accent',
    'group-data-[side=left]:border-border',
    '[&>svg]:size-4',
    '[mask-type:luminance]',
    'text-sm',
    'min-w-[8rem]',
    'ring-[3px]',
    'focus-visible:ring-[3px]',
    'ring-offset-[2px]',
    'ring-[1.5px]',
  ])('passes %s', (c) => expect(rulesOf(cls(c))).not.toContain('arbitrary-color-or-text'));
});

describe('space-utility', () => {
  it.each(['space-x-2', 'space-y-4', 'md:space-y-6', '-space-x-1', 'space-x-reverse'])('flags %s', (c) =>
    expect(rulesOf(cls(c))).toContain('space-utility'),
  );
  it.each(['gap-2', 'gap-x-4', 'spacer', 'space', 'p-2'])('passes %s', (c) => expect(rulesOf(cls(c))).not.toContain('space-utility'));
});

describe('legacy-token', () => {
  it.each([
    'bg-surface',
    'bg-capitol-deep',
    'hover:bg-capitol-elevated/50',
    'border-capitol-surface',
    'text-text-primary',
    'text-text-muted',
    'border-border-light',
    'border-border-lighter',
    'text-gold',
    'bg-gold-bright',
    'border-gold-muted',
    'text-stone',
    'text-stone-light',
    'bg-stone-muted',
    'text-slate-judicial',
    'bg-slate-light',
    'bg-status-passed',
    'text-status-passed-text',
    'bg-danger',
    'text-danger-text',
    'bg-danger-bg',
    'bg-success',
    'bg-success-bg',
    'bg-light-bg',
    'text-light-gold',
  ])('flags %s', (c) => expect(rulesOf(cls(c))).toContain('legacy-token'));
  it.each([
    'bg-surface-foreground-x2',
    'border-border',
    'border-border/50',
    'text-foreground',
    'bg-card',
    'bg-destructive',
    'text-golden',
    'bg-successful',
    'text-textual',
    'rounded-none',
    'bg-background/80',
  ])('passes %s', (c) => expect(rulesOf(cls(c))).not.toContain('legacy-token'));
});

describe('general behaviour', () => {
  it('passes clean token-only markup', () => {
    const src = `
      export const Card = () => (
        <div className={cn('flex gap-2 rounded-none border border-border bg-card text-card-foreground', open && 'bg-muted')}>
          <button className="bg-primary text-primary-foreground hover:bg-primary/90">Go</button>
          <span className="text-muted-foreground">x</span>
        </div>
      );`;
    expect(checkSource(src, 'Card.tsx')).toEqual([]);
  });

  it('reports line and column', () => {
    const src = `const a = 1;\nconst c = "p-2 bg-white/5";\n`;
    expect(checkSource(src, 'a.ts')).toEqual([{ line: 2, col: 16, rule: 'white-black', match: 'bg-white/5' }]);
  });

  it('detects classes in template literals, ternaries and cva-style calls', () => {
    const src = 'const a = `p-2 ${on ? "text-white" : \'bg-gray-100\'}`;';
    expect(rulesOf(src, 'a.ts').sort()).toEqual(['default-palette', 'white-black']);
  });

  it('applies rules inside CSS @apply only', () => {
    const css = '.a { @apply bg-white text-sm; }\n.text-white { color: var(--x); }';
    expect(rulesOf(css, 'a.css')).toEqual(['white-black']);
  });

  it('ignores class-like words in comments', () => {
    expect(rulesOf(`// bg-white\n/* space-x-2 */\nconst a = 1;`, 'a.ts')).toEqual([]);
  });
});

describe('directory walker and CLI', () => {
  const setup = () => {
    const root = mkdtempSync(path.join(tmpdir(), 'lint-tokens-'));
    mkdirSync(path.join(root, 'styles'));
    mkdirSync(path.join(root, 'pages'));
    writeFileSync(path.join(root, 'styles/globals.css'), ':root { --background: #fff; }');
    writeFileSync(path.join(root, 'pages/clean.tsx'), `export const A = () => <a href="#main" className="gap-2 bg-primary" />;`);
    writeFileSync(path.join(root, 'pages/ignored.md'), 'bg-white');
    return root;
  };

  it('passes a clean tree and skips globals.css', () => {
    const root = setup();
    try {
      const result = lintDirectory(root);
      expect(result).toEqual({ files: 1, findings: [] });
      const run = spawnSync(process.execPath, [SCRIPT, root], { encoding: 'utf8' });
      expect(run.status).toBe(0);
      expect(run.stdout).toContain('1 files, 0 findings');
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('fails a dirty tree with file:line:col output', () => {
    const root = setup();
    try {
      writeFileSync(path.join(root, 'pages/dirty.tsx'), `export const B = () => (\n  <div className="space-y-2 bg-white/5" />\n);`);
      const result = lintDirectory(root);
      expect(result.findings.map((f) => [path.basename(f.file), f.line, f.rule])).toEqual([
        ['dirty.tsx', 2, 'space-utility'],
        ['dirty.tsx', 2, 'white-black'],
      ]);
      const run = spawnSync(process.execPath, [SCRIPT, root], { encoding: 'utf8' });
      expect(run.status).toBe(1);
      expect(run.stdout).toMatch(/dirty\.tsx:2:\d+ {2}space-utility {2}space-y-2/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('passes when the directory is missing', () => {
    const run = spawnSync(process.execPath, [SCRIPT, path.join(tmpdir(), 'lint-tokens-does-not-exist')], { encoding: 'utf8' });
    expect(run.status).toBe(0);
    expect(run.stdout).toContain('0 files');
  });
});
