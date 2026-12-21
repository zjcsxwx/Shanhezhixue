import fs from 'node:fs';
const { owner, items } = JSON.parse(fs.readFileSync(process.env.CORPUS_DUMP_FILE, 'utf8')); const base = process.env.SUPABASE_URL.replace(/\/$/, ''); const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=representation' };
const url = base + '/rest/v1/butler_corpus_documents';
const existing = await (await fetch(url + '?select=id,title,source_name&owner_id=eq.' + owner, { headers })).json();
const bySource = new Map(existing.map((x) => [x.title + '\u0000' + x.source_name, x.id])); let inserted = 0, updated = 0;
for (const item of items) {
  const row = { ...item, owner_id: owner, status: 'active', metadata: item.metadata || {} }; const id = bySource.get(item.title + '\u0000' + item.source_name);
  const r = id ? await fetch(url + '?id=eq.' + id, { method: 'PATCH', headers, body: JSON.stringify(row) }) : await fetch(url, { method: 'POST', headers, body: JSON.stringify(row) });
  if (!r.ok) throw new Error('upload failed ' + r.status + ' ' + (await r.text()).slice(0, 200));
  if (id) updated++; else inserted++;
  console.log('OK', item.source_name.split(/[\\/]/).pop(), item.content.length);
}
console.log(JSON.stringify({ total: items.length, inserted, updated }));
