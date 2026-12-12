// Regenerates the compliance block of 0003_seed_config.sql from reference/seed/compliance.json.
import fs from 'node:fs';
const q = v => v == null || v === '' ? "''" : "'" + String(v).replace(/'/g, "''") + "'";
const d = v => v ? q(v) : 'null';
const rows = JSON.parse(fs.readFileSync(new URL('../reference/seed/compliance.json', import.meta.url)));
const out = rows.map(r => `insert into compliance_records (id,category,line,activity,issue,source,url,approval_required,reviewer,approval_date,restrictions,review_date,status) values (${[q(r.id),q(r.category),q(r.line),q(r.activity),q(r.issue),q(r.source),q(r.url),q(r.approval),q(r.reviewer),d(r.approvalDate),q(r.restrictions),d(r.reviewDate),q(r.status)].join(',')});`);
const f = new URL('./migrations/0003_seed_config.sql', import.meta.url);
const lines = fs.readFileSync(f, 'utf8').split('\n').filter(l => !l.startsWith('insert into compliance_records'));
const i = lines.findIndex(l => l.startsWith('-- compliance register'));
lines.splice(i + 1, 0, ...out);
fs.writeFileSync(f, lines.join('\n'));
