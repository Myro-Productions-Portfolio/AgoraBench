import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ROUTES } from './routes';

const ROOT = path.join('test-results', 'overhaul');
const PROJECTS = ['desktop', 'mobile'] as const;
const TARGETS = ['live', 'local'] as const;

function cell(target: string, project: string, id: string): string {
  const rel = `${target}/${project}/${id}.png`;
  if (!existsSync(path.join(ROOT, rel))) return `<td class="missing">${target}: no capture</td>`;
  return `<td><div class="cap">${target}</div><img loading="lazy" src="${rel}"></td>`;
}

const rows = PROJECTS.map((project) => {
  const body = ROUTES.map(
    (r) => `<tr><th>${r.id}<br><small>${r.path}</small></th>${TARGETS.map((t) => cell(t, project, r.id)).join('')}</tr>`,
  ).join('\n');
  return `<h2>${project}</h2><table>${body}</table>`;
}).join('\n');

const html = `<!doctype html><meta charset="utf-8"><title>Overhaul contact sheet</title>
<style>
body{background:#0b1220;color:#d7dfee;font:13px system-ui,sans-serif;margin:16px}
table{border-collapse:collapse;width:100%}
th,td{border:1px solid #243049;padding:6px;vertical-align:top}
th{width:160px;text-align:left}
img{max-width:100%;display:block}
.cap{color:#8fa3c4;margin-bottom:4px}
.missing{color:#8fa3c4}
</style>${rows}`;

writeFileSync(path.join(ROOT, 'contact-sheet.html'), html);
console.log(`[contact-sheet] ${path.join(ROOT, 'contact-sheet.html')}`);
