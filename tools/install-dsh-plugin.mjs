#!/usr/bin/env node
/** 把仓库内大肥鱼面板装入当前 DSH desktop profile；只注入公开 Supabase URL/anon key，不含服务端密钥。 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)); const root = path.resolve(here, '..');
const src = path.join(root, 'dsh-plugin', 'dafeiyu-second-brain');
const profile = process.env.DSH_PROFILE_DIR || path.join(os.homedir(), '.dsh', 'profiles', 'desktop');
const dest = path.join(profile, 'node_modules', 'dsh-dafeiyu-second-brain');
const env = Object.fromEntries(fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/).filter((l) => l.includes('=') && !l.trim().startsWith('#')).map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^['"]|['"]$/g, '')]; }));
if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) throw new Error('missing_public_supabase_env');
fs.mkdirSync(dest, { recursive: true });
for (const f of ['package.json', 'index.js', 'cordis.patch.yml', 'README.md']) fs.copyFileSync(path.join(src, f), path.join(dest, f));
const client = fs.readFileSync(path.join(src, 'client.js'), 'utf8').replace('__SUPABASE_URL__', env.VITE_SUPABASE_URL).replace('__SUPABASE_ANON_KEY__', env.VITE_SUPABASE_ANON_KEY);
fs.writeFileSync(path.join(dest, 'client.js'), client, 'utf8');
const pkgFile = path.join(profile, 'package.json'); const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
if (!pkg.dependencies) pkg.dependencies = {};
pkg.dependencies['dsh-dafeiyu-second-brain'] = '0.1.0';
if (!pkg.dsh.profile.bundles.includes('dsh-dafeiyu-second-brain')) pkg.dsh.profile.bundles.push('dsh-dafeiyu-second-brain');
const bak = path.join(profile, 'package.json.before-dafeiyu'); if (!fs.existsSync(bak)) fs.copyFileSync(pkgFile, bak);
fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ installed: dest, bundleRegistered: true, publicConfigInjected: true, restartRequired: true }));
