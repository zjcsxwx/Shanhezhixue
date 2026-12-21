window.__ModuleLoader__.load({
  id: 'dsh-dafeiyu-second-brain',
  factory(require) {
    'use strict'
    const React = require('react')
    const h = React.createElement
    const { useEffect, useMemo, useRef, useState } = React
    const PANEL_ID = 'dafeiyu-second-brain'
    const SESSION_KEY = 'dsh.dafeiyu-second-brain.session.v1'
    const CFG = { url: '__SUPABASE_URL__', anon: '__SUPABASE_ANON_KEY__' }
    const TIER = {
      short: { label: '短期记忆', color: '#38bdf8', bg: 'rgba(56,189,248,.12)' },
      long: { label: '长期记忆', color: '#a78bfa', bg: 'rgba(167,139,250,.12)' },
      foundation: { label: '底层记忆', color: '#fbbf24', bg: 'rgba(251,191,36,.12)' },
    }
    const css = {
      root: { height: '100%', overflow: 'auto', background: 'radial-gradient(circle at 12% 0%, #172554 0, transparent 36%), radial-gradient(circle at 88% 8%, #312e81 0, transparent 34%), #07101f', color: '#e2e8f0', fontFamily: 'ui-sans-serif,system-ui,"Microsoft YaHei",sans-serif', padding: '28px clamp(18px,4vw,48px) 56px' },
      inner: { maxWidth: 1160, margin: '0 auto' },
      card: { background: 'rgba(15,23,42,.72)', border: '1px solid rgba(148,163,184,.16)', borderRadius: 22, padding: 20, boxShadow: '0 18px 50px -28px rgba(0,0,0,.8)' },
      btn: { border: 0, borderRadius: 12, padding: '9px 14px', fontWeight: 750, cursor: 'pointer', fontSize: 12 },
      input: { width: '100%', boxSizing: 'border-box', border: '1px solid rgba(148,163,184,.24)', borderRadius: 12, padding: '11px 13px', background: 'rgba(2,6,23,.55)', color: '#f8fafc', outline: 'none', fontSize: 13 },
    }
    function readSession() { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null') } catch { return null } }
    function writeSession(v) { if (v) localStorage.setItem(SESSION_KEY, JSON.stringify(v)); else localStorage.removeItem(SESSION_KEY) }
    async function refreshSession(s) {
      if (s.expires_at && s.expires_at * 1000 > Date.now() + 60000) return s
      const r = await fetch(`${CFG.url}/auth/v1/token?grant_type=refresh_token`, { method: 'POST', headers: { apikey: CFG.anon, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refresh_token }) })
      if (!r.ok) throw new Error('session_expired')
      const n = await r.json(); const next = { ...s, ...n }; writeSession(next); return next
    }
    async function signIn(email, password) {
      const r = await fetch(`${CFG.url}/auth/v1/token?grant_type=password`, { method: 'POST', headers: { apikey: CFG.anon, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(data.error_description || data.msg || '登录失败，请检查邮箱与密码')
      writeSession(data); return data
    }
    async function invoke(action, payload = {}) {
      let s = readSession(); if (!s) throw new Error('not_signed_in'); s = await refreshSession(s); writeSession(s)
      const r = await fetch(`${CFG.url}/functions/v1/butler-core`, { method: 'POST', headers: { apikey: CFG.anon, Authorization: `Bearer ${s.access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...payload }) })
      const data = await r.json().catch(() => ({})); if (!r.ok || data.ok === false) throw new Error(data.error || `HTTP ${r.status}`); return data.data
    }
    function fmtTime(v) { const d = new Date(v); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) }
    function Pill({ children, color = '#818cf8' }) { return h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 5, borderRadius: 999, padding: '3px 9px', fontSize: 11, fontWeight: 700, color, background: 'rgba(255,255,255,.055)', border: '1px solid rgba(148,163,184,.15)' } }, children) }
    function Stat({ label, value, color }) { return h('div', { style: { ...css.card, padding: '14px 16px', borderRadius: 16, minWidth: 115, flex: '1 1 115px' } }, h('div', { style: { fontSize: 11, color: '#94a3b8', fontWeight: 700 } }, label), h('div', { style: { fontSize: 26, fontWeight: 900, color: color || '#f8fafc', marginTop: 4 } }, value)) }
    function Login({ onDone }) {
      const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
      const submit = async (e) => { e.preventDefault(); setBusy(true); setErr(''); try { await signIn(email.trim(), password); onDone() } catch (x) { setErr(String(x.message || x)) } finally { setBusy(false) } }
      return h('div', { style: { ...css.root, minHeight: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' } }, h('form', { onSubmit: submit, style: { ...css.card, width: 'min(430px,92vw)', padding: 30, background: 'rgba(15,23,42,.88)' } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 12 } }, h('div', { style: { width: 46, height: 46, borderRadius: 16, background: 'linear-gradient(135deg,#38bdf8,#818cf8)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24 } }, '🐋'), h('div', null, h('div', { style: { fontWeight: 900, fontSize: 20 } }, '大肥鱼 · AI 学习第二大脑'), h('div', { style: { fontSize: 11, color: '#94a3b8', marginTop: 3 } }, 'DSH 与网站共用同一份私人记忆'))),
        h('p', { style: { color: '#94a3b8', fontSize: 12, lineHeight: 1.8, margin: '20px 0 16px' } }, '用与山河智学网站相同的邮箱和密码登录。密码只提交给 Supabase Auth，本机仅保存可刷新的会话。'),
        h('label', { style: { display: 'block', fontSize: 11, color: '#c7d2fe', fontWeight: 700, marginBottom: 6 } }, '邮箱'), h('input', { type: 'email', required: true, value: email, onChange: (e) => setEmail(e.target.value), style: css.input, placeholder: 'you@example.com', autoComplete: 'username' }),
        h('label', { style: { display: 'block', fontSize: 11, color: '#c7d2fe', fontWeight: 700, margin: '14px 0 6px' } }, '密码'), h('input', { type: 'password', required: true, value: password, onChange: (e) => setPassword(e.target.value), style: css.input, placeholder: '与网站登录密码相同', autoComplete: 'current-password' }),
        err ? h('div', { style: { marginTop: 12, padding: '9px 11px', borderRadius: 10, color: '#fecdd3', background: 'rgba(244,63,94,.13)', fontSize: 12 } }, err) : null,
        h('button', { type: 'submit', disabled: busy, style: { ...css.btn, width: '100%', marginTop: 18, padding: '12px', color: '#061225', background: 'linear-gradient(90deg,#38bdf8,#818cf8)', fontSize: 13 } }, busy ? '正在连接…' : '连接我的第二大脑'),
        h('div', { style: { fontSize: 10, color: '#64748b', lineHeight: 1.7, marginTop: 14 } }, '当前连接模式：账号直连。仅支持邮箱密码；如只使用验证码登录，需要在网站侧增加设备配对。'))) 
    }
    function PlansTab({ plans, runs, items, choices, act, busy }) {
      return h('div', { style: { display: 'grid', gap: 18, gridTemplateColumns: 'minmax(0,1.5fr) minmax(280px,1fr)' } },
        h('div', null,
          h('div', { style: { fontSize: 12, color: '#c4b5fd', fontWeight: 800, marginBottom: 10 } }, '双轨学习计划 · 同源自动推进，分叉等待主人选择'),
          plans.length === 0 ? h('div', { style: { ...css.card, color: '#94a3b8', fontSize: 12 } }, '还没有自主学习计划。请先在网站「脑图与计划」里创建，插件会立即显示。') : plans.map((p) => {
            const its = items.filter((i) => i.plan_id === p.id); const done = its.filter((i) => i.status === 'done').length; const pct = its.length ? Math.round(done / its.length * 100) : 0
            return h('div', { key: p.id, style: { ...css.card, marginBottom: 12, borderColor: 'rgba(167,139,250,.3)' } },
              h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' } }, h('div', { style: { fontWeight: 850, fontSize: 15 } }, p.title), h(Pill, { color: p.status === 'active' ? '#6ee7b7' : p.status === 'paused' ? '#fcd34d' : '#94a3b8' }, `${p.status} · v${p.version}`)),
              h('div', { style: { color: '#94a3b8', fontSize: 12, margin: '7px 0 10px', lineHeight: 1.7 } }, p.goal),
              h('div', { style: { height: 6, borderRadius: 9, background: 'rgba(255,255,255,.08)', overflow: 'hidden' } }, h('div', { style: { height: '100%', width: pct + '%', background: 'linear-gradient(90deg,#8b5cf6,#38bdf8)' } })),
              h('div', { style: { fontSize: 11, color: '#a5b4fc', margin: '7px 0' } }, `${done}/${its.length} · ${pct}% · 自动迭代 ${p.auto_cycles}/${p.max_auto_cycles}`),
              (() => { const choice = (choices || []).find((c) => c.plan_id === p.id && c.status === 'pending'); return choice ? h('div', { style: { margin: '10px 0', padding: 12, borderRadius: 14, background: 'rgba(120,53,15,.38)', border: '1px solid rgba(251,191,36,.38)' } }, h('div', { style: { fontSize: 12, fontWeight: 850, color: '#fde68a' } }, '需要你选择后继续 · ' + choice.prompt), choice.reason ? h('div', { style: { fontSize: 11, color: '#fcd34d', marginTop: 4 } }, choice.reason) : null, h('div', { style: { display: 'grid', gap: 7, marginTop: 9 } }, (choice.options || []).map((o, idx) => h('button', { key: idx, disabled: !!busy, onClick: () => act('plan_choose', { choiceId: choice.id, optionIndex: idx }), style: { textAlign: 'left', borderRadius: 11, border: '1px solid rgba(251,191,36,.28)', background: 'rgba(2,6,23,.42)', color: '#fef3c7', padding: '8px 10px', cursor: 'pointer' } }, h('div', { style: { fontSize: 12, fontWeight: 800 } }, o.label), h('div', { style: { fontSize: 11, color: '#fcd34d', marginTop: 3, lineHeight: 1.6 } }, o.detail))))) : null })(),
              h('div', { style: { display: 'grid', gap: 6 } }, its.map((it, idx) => h('div', { key: it.id || idx, style: { display: 'flex', gap: 8, fontSize: 12, lineHeight: 1.6, color: it.status === 'done' ? '#64748b' : it.status === 'in_progress' ? '#e0e7ff' : '#94a3b8', textDecoration: it.status === 'done' ? 'line-through' : 'none' } }, h('span', null, it.status === 'done' ? '✓' : it.status === 'in_progress' ? '◉' : '○'), h('span', { style: { minWidth: 0 } }, it.title, it.result ? h('div', { style: { fontSize: 10, color: '#6ee7b7', marginTop: 3, lineHeight: 1.6 } }, '产出：' + it.result) : null)))),
              h('div', { style: { display: 'flex', gap: 8, marginTop: 12 } },
                p.status === 'active'
                  ? h('button', { onClick: () => act('plan_set_status', { id: p.id, status: 'paused' }), style: { ...css.btn, background: 'rgba(251,191,36,.14)', color: '#fcd34d' } }, '暂停自主推进')
                  : h('button', { onClick: () => act('plan_set_status', { id: p.id, status: 'active' }), style: { ...css.btn, background: '#34d399', color: '#022c22' } }, p.status === 'paused' ? '继续自主推进' : '启动自主推进'),
                h('button', { onClick: () => act('plan_tick', { id: p.id }), style: { ...css.btn, background: 'rgba(129,140,248,.18)', color: '#c7d2fe' } }, '立即推进一步')))
          })),
        h('div', { style: css.card },
          h('div', { style: { fontSize: 12, fontWeight: 850, color: '#c7d2fe', marginBottom: 10 } }, '实时运行记录'),
          runs.length === 0 ? h('div', { style: { fontSize: 12, color: '#64748b' } }, '计划运行后会立即出现在这里。') : runs.filter((r) => plans.some((p) => p.id === r.plan_id)).slice(0, 30).map((r) => h('div', { key: r.id, style: { padding: '9px 0', borderBottom: '1px solid rgba(148,163,184,.1)' } },
            h('div', { style: { display: 'flex', gap: 7, alignItems: 'center', fontSize: 11 } }, h('span', { style: { width: 6, height: 6, borderRadius: 9, background: r.actor === 'autonomous' ? '#a78bfa' : '#34d399' } }), h('b', { style: { color: '#ddd6fe' } }, r.actor === 'autonomous' ? '自主推进' : '主人操作'), h('span', { style: { color: '#64748b' } }, `#${r.run_no} ${r.action}`)),
            h('div', { style: { fontSize: 11, color: '#94a3b8', lineHeight: 1.7, marginTop: 4 } }, r.summary), h('div', { style: { fontSize: 10, color: '#64748b', marginTop: 3 } }, fmtTime(r.created_at))))))
    }

    function LocalRadar({ files, scanning, scanInfo, onScan, onImport, imported, busy }) {
      return h('div', { style: { ...css.card, marginBottom: 18, borderColor: 'rgba(56,189,248,.26)', background: 'rgba(8,47,73,.38)' } },
        h('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 } },
          h('div', null, h('div', { style: { fontSize: 13, fontWeight: 850, color: '#7dd3fc' } }, 'DSH 本地文件雷达 · 所有工作区'), h('div', { style: { fontSize: 11, color: '#94a3b8', marginTop: 4 } }, scanInfo || '自动发现 DSH 各工作区的笔记、文档与代码文本，可一键导入云端语料库。')),
          h('button', { onClick: onScan, disabled: scanning, style: { ...css.btn, background: 'rgba(56,189,248,.16)', color: '#7dd3fc', border: '1px solid rgba(56,189,248,.25)' } }, scanning ? '正在扫描工作区…' : '重新扫描')),
        files.length ? h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 12, maxHeight: 116, overflow: 'auto' } }, files.map((f) => h('button', { key: f.path, disabled: !!busy || imported[f.path], onClick: () => onImport(f), title: `${f.cwd}/${f.path}`, style: { ...css.btn, padding: '6px 10px', fontSize: 11, background: imported[f.path] ? 'rgba(52,211,153,.14)' : 'rgba(15,23,42,.72)', color: imported[f.path] ? '#6ee7b7' : '#bae6fd', border: '1px solid rgba(148,163,184,.16)', maxWidth: 310, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, `${imported[f.path] ? '✓ 已导入' : busy === 'import:' + f.path ? '导入中…' : '＋导入'} ${f.name}`))) : h('div', { style: { marginTop: 10, fontSize: 11, color: '#64748b' } }, scanning ? '正在遍历工作区…' : '未发现可导入文本，或当前会话工作区为空。')
      )
    }
    function WritingMerger({ records, selected, onToggle, onSelectAll, onImport, uploading, info }) {
      return h('div', { style: { ...css.card, marginBottom: 14, borderColor: 'rgba(251,191,36,.28)', background: 'rgba(69,26,3,.22)' } },
        h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' } },
          h('div', null, h('div', { style: { fontSize: 13, fontWeight: 850, color: '#fcd34d' } }, `我的写作语料库 · 本机离线 ${records.length} 份`), h('div', { style: { fontSize: 11, color: '#94a3b8', marginTop: 4 } }, info || '本机旧插件保持离线独立。这里由你勾选后手动导入到云端；已导入且未变化的记录会跳过，离线修改过的会更新云端副本。')),
          h('div', { style: { display: 'flex', gap: 6 } }, h('button', { onClick: onSelectAll, style: { ...css.btn, background: 'rgba(251,191,36,.13)', color: '#fcd34d', border: '1px solid rgba(251,191,36,.22)' } }, selected.size === records.length && records.length ? '清空选择' : '全选'), h('button', { disabled: uploading || !selected.size, onClick: onImport, style: { ...css.btn, background: '#fbbf24', color: '#451a03', opacity: uploading || !selected.size ? .45 : 1 } }, uploading ? '同步中…' : `导入所选 ${selected.size} 份`))),
        records.length ? h('div', { style: { display: 'grid', gap: 6, gridTemplateColumns: 'repeat(auto-fill,minmax(250px,1fr))', marginTop: 12, maxHeight: 190, overflow: 'auto' } }, records.map((r) => h('label', { key: r.id, style: { display: 'flex', gap: 8, alignItems: 'flex-start', padding: '8px 10px', borderRadius: 11, background: selected.has(r.id) ? 'rgba(251,191,36,.12)' : 'rgba(2,6,23,.35)', border: '1px solid rgba(148,163,184,.13)', cursor: 'pointer' } }, h('input', { type: 'checkbox', checked: selected.has(r.id), onChange: () => onToggle(r.id), style: { marginTop: 2 } }), h('span', { style: { minWidth: 0 } }, h('span', { style: { display: 'block', fontSize: 12, fontWeight: 750, color: '#fef3c7', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, r.title), h('span', { style: { display: 'block', fontSize: 10, color: '#94a3b8', marginTop: 2 } }, `${r.type || '未分类'} · ${String(r.content || '').trim() ? `${String(r.content).length} 字` : r.source ? '导入时读取本地原文' : '正文为空'} · ${fmtTime(r.updatedAt)}`))))) : h('div', { style: { fontSize: 11, color: '#94a3b8', marginTop: 10 } }, '尚未检测到旧写作语料库记录。可先在左侧「我的写作语料库」中离线编辑，再回来手动导入。'),
      )
    }
    function DropUploader({ onFiles, uploading, info }) {
      const [over, setOver] = useState(false)
      return h('div', { onDragOver: (e) => { e.preventDefault(); if (!over) setOver(true) }, onDragLeave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(false) }, onDrop: (e) => { e.preventDefault(); setOver(false); if (!uploading) onFiles(Array.from(e.dataTransfer.files || [])) }, style: { ...css.card, marginBottom: 18, borderStyle: 'dashed', borderWidth: 2, borderColor: over ? '#38bdf8' : 'rgba(56,189,248,.32)', background: over ? 'rgba(14,116,144,.3)' : 'rgba(8,47,73,.34)', transition: 'all .15s' } },
        h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', justifyContent: 'space-between' } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 12 } }, h('div', { style: { width: 42, height: 42, borderRadius: 14, background: 'rgba(56,189,248,.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 } }, '⬆️'), h('div', null, h('div', { style: { fontSize: 13, fontWeight: 850, color: '#7dd3fc' } }, uploading ? '正在解析并上传到私人语料库…' : '拖拽文件到这里，或在线上传语料'), h('div', { style: { fontSize: 11, color: '#94a3b8', marginTop: 4 } }, info || '支持 TXT、Markdown、JSON、CSV、代码文本与 DOCX；可一次拖入多个文件，自动提取正文并同步到网站脑图。')))),
          h('label', { style: { ...css.btn, background: overwriteSafe(over), color: '#061225', display: 'inline-block' } }, uploading ? '请稍候' : '选择文件', h('input', { type: 'file', multiple: true, accept: '.txt,.md,.markdown,.json,.csv,.py,.ts,.tsx,.js,.mjs,.html,.css,.sql,.yml,.yaml,.docx', style: { display: 'none' }, onChange: (e) => { const files = Array.from(e.target.files || []); e.target.value = ''; if (files.length && !uploading) onFiles(files) } })))
    }
    function overwriteSafe(over) { return over ? '#7dd3fc' : '#38bdf8' }
    function Body({ snap, reload, error, scanning, scanInfo, uploadDropped, writingRecords, writingSelected, toggleWriting, selectAllWriting, importWriting, writingInfo }) {
      const [tab, setTab] = useState('memory'); const [busy, setBusy] = useState(''); const [label, setLabel] = useState(''); const [detail, setDetail] = useState(''); const [localError, setLocalError] = useState('')
      const memories = snap?.memories || []; const plans = (snap?.plans || []); const runs = (snap?.runs || []); const docs = (snap?.corpus || []).filter((d) => d.status === 'active'); const signals = snap?.signals || []
      const counts = useMemo(() => ({ short: memories.filter((m) => m.tier === 'short').length, long: memories.filter((m) => m.tier === 'long').length, foundation: memories.filter((m) => m.tier === 'foundation').length }), [memories])
      const act = async (name, payload) => { if (busy) return; setBusy(name); try { await invoke(name, payload); await reload() } catch (e) { console.error('[dafeiyu]', String(e.message || e)) } finally { setBusy('') } }
      const addMemory = async () => { if (!label.trim() || !detail.trim()) return; await act('memory_save', { label: label.trim(), detail: detail.trim(), type: 'preference', tier: 'short' }); setLabel(''); setDetail('') }
      const tabs = [['memory', '记忆页'], ['plans', '自主学习计划'], ['corpus', '语料库']]
      return h('div', { style: css.root }, h('div', { style: css.inner },
        h('header', { style: { display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 14 } }, h('div', { style: { width: 52, height: 52, borderRadius: 18, background: 'linear-gradient(135deg,#0ea5e9,#8b5cf6)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, boxShadow: '0 0 30px rgba(99,102,241,.38)' } }, '🐋'), h('div', null, h('div', { style: { fontSize: 11, letterSpacing: 1.6, color: '#7dd3fc', fontWeight: 800 } }, 'DSH × SHANHE · COGNITIVE EXTENSION'), h('h1', { style: { fontSize: 'clamp(22px,2.5vw,32px)', fontWeight: 900, margin: '4px 0 0', letterSpacing: -.6 } }, '大肥鱼 · AI 学习第二大脑'), h('div', { style: { color: '#94a3b8', fontSize: 12, marginTop: 5 } }, `${snap?.persona?.name || '大肥鱼'} · ${snap?.goal?.title || '法语笔译'} · 与网站实时互通`))),
          h('div', { style: { display: 'flex', gap: 8, alignItems: 'center' } }, h('button', { onClick: () => reload(), style: { ...css.btn, background: 'rgba(255,255,255,.07)', color: '#c7d2fe', border: '1px solid rgba(148,163,184,.2)' } }, '同步'), h('button', { onClick: () => { writeSession(null); window.location.reload() }, style: { ...css.btn, background: 'transparent', color: '#94a3b8', border: '1px solid rgba(148,163,184,.18)' } }, '退出'))),
        (error || localError) ? h('div', { style: { background: 'rgba(244,63,94,.14)', border: '1px solid rgba(251,113,133,.3)', borderRadius: 12, padding: '9px 13px', marginBottom: 14, fontSize: 12, color: '#fecdd3' } }, error || localError) : null,
        h('div', { style: { display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 20 } }, tabs.map(([id, name]) => h('button', { key: id, onClick: () => setTab(id), style: { ...css.btn, color: tab === id ? '#061225' : '#94a3b8', background: tab === id ? 'linear-gradient(90deg,#38bdf8,#818cf8)' : 'rgba(255,255,255,.045)' } }, name))),
        tab === 'corpus' ? h(WritingMerger, { records: writingRecords || [], selected: writingSelected || new Set(), onToggle: toggleWriting, onSelectAll: selectAllWriting, onImport: importWriting, uploading: scanning, info: writingInfo }) : null,
        (tab === 'memory' || tab === 'corpus') ? h(DropUploader, { onFiles: uploadDropped, uploading: scanning, info: scanInfo }) : null,
        tab === 'memory' ? h('div', null,
          h('div', { style: { display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 18 } }, h(Stat, { label: '短期经验', value: counts.short, color: '#38bdf8' }), h(Stat, { label: '长期模式', value: counts.long, color: '#a78bfa' }), h(Stat, { label: '底层原则', value: counts.foundation, color: '#fbbf24' }), h(Stat, { label: '自建语料', value: docs.length, color: '#34d399' }), h(Stat, { label: '自主计划', value: plans.length, color: '#f0abfc' })),
          h('div', { style: { display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))' } },
            h('div', { style: css.card }, h('div', { style: { fontSize: 12, fontWeight: 850, color: '#c7d2fe', marginBottom: 10 } }, '认知核心 · 人格价值'), h('div', { style: { fontSize: 20, fontWeight: 900, marginBottom: 6 } }, snap?.persona?.name || '大肥鱼'), h('p', { style: { fontSize: 12, lineHeight: 1.8, color: '#94a3b8', margin: '0 0 12px' } }, snap?.persona?.tone || ''), h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6 } }, (snap?.persona?.values || []).map((v, i) => h(Pill, { key: i, color: '#fda4af' }, v))),
              h('div', { style: { borderTop: '1px solid rgba(148,163,184,.14)', marginTop: 16, paddingTop: 14 } }, h('div', { style: { fontSize: 11, fontWeight: 800, color: '#5eead4', marginBottom: 8 } }, `B 站大肥鱼印记 · ${signals.length} 条`), h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 110, overflow: 'auto' } }, signals.length ? signals.slice(0, 20).map((s, i) => h(Pill, { key: s.id || i, color: s.kind === 'interest' ? '#5eead4' : s.kind === 'friction' ? '#fda4af' : '#93c5fd' }, `${s.kind} · ${s.label}`)) : h('span', { style: { color: '#64748b', fontSize: 11 } }, '暂无 B 站兴趣或行为信号')))),
            h('div', { style: css.card }, h('div', { style: { fontSize: 12, fontWeight: 850, color: '#c7d2fe', marginBottom: 8 } }, '把新经验写进短期记忆'), h('input', { value: label, onChange: (e) => setLabel(e.target.value), placeholder: '标题，例如：法译汉先找谓语', style: { ...css.input, marginBottom: 8 } }), h('textarea', { value: detail, onChange: (e) => setDetail(e.target.value), rows: 4, placeholder: '具体证据、适用条件或反例。保存后立刻出现在网站脑图。', style: { ...css.input, resize: 'vertical', lineHeight: 1.7 } }), h('button', { disabled: !!busy || !label.trim() || !detail.trim(), onClick: addMemory, style: { ...css.btn, marginTop: 10, color: '#042f2e', background: '#2dd4bf', opacity: busy ? .5 : 1 } }, busy === 'memory_save' ? '写入中…' : '写入共享短期记忆')),
          ),
          h('div', { style: { marginTop: 20 } }, h('div', { style: { fontSize: 12, fontWeight: 800, color: '#94a3b8', margin: '0 0 10px' } }, `三层记忆 · ${memories.length} 条`), memories.length === 0 ? h('div', { style: { ...css.card, color: '#64748b', fontSize: 12 } }, '还没有记忆。可以在上方写入第一条短期经验，或到网站脑图上传语料。') : h('div', { style: { display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))' } }, memories.map((m) => { const t = TIER[m.tier] || TIER.long; return h('div', { key: m.id, style: { ...css.card, padding: 15, background: t.bg, borderColor: t.color + '33' } }, h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' } }, h('span', { style: { fontSize: 10, color: t.color, fontWeight: 850 } }, `${t.label} · ${Math.round(Number(m.strength) * 100)}%${m.locked ? ' · 已锁定' : ''}`), h('span', { style: { fontSize: 10, color: '#64748b' } }, m.type)), h('div', { style: { fontWeight: 800, fontSize: 14, margin: '8px 0 5px' } }, m.label), h('div', { style: { fontSize: 12, color: '#cbd5e1', lineHeight: 1.7, whiteSpace: 'pre-wrap' } }, m.detail), h('div', { style: { height: 4, borderRadius: 9, background: 'rgba(255,255,255,.08)', marginTop: 10, overflow: 'hidden' } }, h('div', { style: { width: `${Math.round(Number(m.strength) * 100)}%`, height: '100%', background: t.color } })), h('div', { style: { fontSize: 10, color: '#64748b', marginTop: 6 } }, `强化 ${m.reinforcement_count || 0} 次${m.source ? ` · ${m.source}` : ''}`)) })))
        ) : null,
        tab === 'plans' ? h(PlansTab, { plans, runs, items: snap && snap.items ? snap.items : [], choices: snap && snap.choices ? snap.choices : [], act, busy }) : null,
        tab === 'corpus' ? h('div', null, h('div', { style: { fontSize: 12, color: '#6ee7b7', fontWeight: 800, marginBottom: 10 } }, `在线语料库 · ${docs.length} 份 · 与网站脑图互通`), docs.length === 0 ? h('div', { style: { ...css.card, color: '#94a3b8', fontSize: 12 } }, '还没有语料。在网站「脑图与计划 → 上传语料」添加文本，插件立即可见。') : h('div', { style: { display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))' } }, docs.map((d) => h('div', { key: d.id, style: { ...css.card, borderColor: 'rgba(52,211,153,.24)' } }, h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: 8 } }, h('b', { style: { fontSize: 14 } }, d.title), h(Pill, { color: '#6ee7b7' }, d.kind || 'note')), h('div', { style: { display: 'flex', gap: 5, flexWrap: 'wrap', margin: '9px 0' } }, (d.tags || []).map((t) => h(Pill, { key: t, color: '#6ee7b7' }, '#' + t))), h('div', { style: { fontSize: 12, color: '#cbd5e1', whiteSpace: 'pre-wrap', lineHeight: 1.8, maxHeight: 180, overflow: 'auto' } }, d.content), h('div', { style: { fontSize: 10, color: '#64748b', marginTop: 8 } }, `${String(d.content || '').length} 字 · 更新 ${fmtTime(d.updated_at)}`))))) : null,
      ))
    }
    let autoBusy = false
    async function backgroundAutoTick() {
      if (autoBusy || document.visibilityState !== 'visible' || !readSession()) return
      autoBusy = true
      try {
        const current = await invoke('brain_bootstrap')
        const waiting = new Set((current.choices || []).filter((c) => c.status === 'pending').map((c) => c.plan_id)); const active = (current.plans || []).find((p) => p.status === 'active' && !waiting.has(p.id))
        if (active) await invoke('plan_tick', { id: active.id })
      } catch { /* 网络断开时下一轮重试；不弹窗打断 DSH 当前任务 */ } finally { autoBusy = false }
    }
    function PopupFrame({ children, onClose }) {
      const [pos, setPos] = useState(() => { try { const v = JSON.parse(localStorage.getItem('dsh.dafeiyu.window.v1') || 'null'); if (v && Number.isFinite(v.x) && Number.isFinite(v.y)) return v } catch {} return { x: Math.max(24, window.innerWidth - 1090), y: 72 } })
      const drag = useRef(null)
      const down = (e) => { if (e.button !== undefined && e.button !== 0) return; drag.current = { sx: e.clientX, sy: e.clientY, x: pos.x, y: pos.y }; try { e.currentTarget.setPointerCapture(e.pointerId) } catch {} }
      const move = (e) => { if (!drag.current) return; const x = Math.max(-860, Math.min(window.innerWidth - 280, drag.current.x + e.clientX - drag.current.sx)); const y = Math.max(0, Math.min(window.innerHeight - 72, drag.current.y + e.clientY - drag.current.sy)); setPos({ x, y }) }
      const up = () => { if (!drag.current) return; drag.current = null; try { localStorage.setItem('dsh.dafeiyu.window.v1', JSON.stringify(pos)) } catch {} }
      const width = Math.min(1080, Math.max(680, window.innerWidth - 60)); const height = Math.min(800, Math.max(520, window.innerHeight - 96))
      return h('div', { style: { position: 'fixed', inset: 0, zIndex: 2147483000, pointerEvents: 'none' } },
        h('div', { style: { position: 'absolute', left: pos.x, top: pos.y, width, height, pointerEvents: 'auto', display: 'flex', flexDirection: 'column', borderRadius: 22, overflow: 'hidden', border: '1px solid rgba(129,140,248,.38)', boxShadow: '0 28px 80px -18px rgba(0,0,0,.78), 0 0 0 1px rgba(255,255,255,.04)', background: '#07101f', resize: 'both' } },
          h('div', { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up, title: '按住拖动窗口', style: { height: 38, flexShrink: 0, cursor: 'move', userSelect: 'none', touchAction: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 10px 0 16px', background: 'linear-gradient(90deg,#0f172a,#1e1b4b 60%,#172554)', borderBottom: '1px solid rgba(148,163,184,.16)' } },
            h('div', { style: { display: 'flex', alignItems: 'center', gap: 9, fontSize: 11, fontWeight: 800, color: '#c7d2fe', letterSpacing: .5 } }, h('span', { style: { display: 'inline-flex', gap: 5 } }, [['#fb7185'], ['#fbbf24'], ['#34d399']].map(([c], i) => h('span', { key: i, style: { width: 7, height: 7, borderRadius: 9, background: c } }))), '大肥鱼 · 第二大脑 · 可拖动窗口'),
            h('button', { onPointerDown: (e) => e.stopPropagation(), onClick: onClose, title: '关闭窗口，不结束当前会话', style: { width: 28, height: 26, borderRadius: 8, border: '1px solid rgba(148,163,184,.26)', background: 'rgba(15,23,42,.72)', color: '#e2e8f0', fontSize: 18, lineHeight: '22px', cursor: 'pointer' } }, '×')),
          h('div', { style: { flex: 1, minHeight: 0, overflow: 'hidden' } }, children)))
    }
    const TEXT_EXT = ['.md', '.markdown', '.txt', '.json', '.csv', '.yml', '.yaml', '.py', '.ts', '.tsx', '.js', '.mjs', '.html', '.css', '.sql']
    const WRITING_KEY = 'dsh.writing-corpus.66fe49a8-060f-4f93-8bd1-d6c6320f476c.v1'
    function readWritingRecords() { try { const raw = localStorage.getItem(WRITING_KEY); if (!raw) return []; const data = JSON.parse(raw); const list = Array.isArray(data) ? data : (data && Array.isArray(data.records) ? data.records : []); return list.filter((r) => r && typeof r.id === 'string' && typeof r.title === 'string' && typeof r.content === 'string') } catch { return [] } }
    function writingKind(r) { return r.type === '写作规范' ? 'method' : r.type === '公开文献' ? 'excerpt' : r.type === '参考范文' ? 'excerpt' : r.type === '本人样本' ? 'note' : 'note' }
    async function hydrateWritingContent(rec, ctx) {
      const own = String(rec.content || '').trim(); if (own) return own
      const source = String(rec.source || '').trim(); if (!source) return ''
      const wf = ctx && ctx.remote && ctx.remote.workspaceFiles; if (!wf || typeof wf.readBytes !== 'function') throw new Error('当前 DSH 无法读取本地原文')
      let sessions; try { sessions = ctx.sessions.list.getSnapshot() } catch { sessions = null } const ids = sessions && Array.isArray(sessions.ids) ? sessions.ids.slice(0, 12) : []
      for (const id of ids) { const abort = new AbortController(); const timer = setTimeout(() => abort.abort(), 8000); try { const result = await wf.readBytes(id, source, {}, abort.signal); if (result && result.ok && result.value && result.value.data) { const raw = result.value.data instanceof Uint8Array ? result.value.data : new Uint8Array(result.value.data); const text = new TextDecoder('utf-8').decode(raw).trim(); if (text) return text.slice(0, 80000) } } catch {} finally { clearTimeout(timer) } }
      throw new Error(`离线正文为空，且无法从来源读取原文：${source}`)
    }
    async function extractDocx(file) {
      const buf = await file.arrayBuffer(); const view = new DataView(buf); const dec = new TextDecoder('utf-8'); let off = 0
      while (off + 30 <= buf.byteLength) {
        if (view.getUint32(off, true) !== 0x04034b50) { off++; continue }
        const method = view.getUint16(off + 8, true), size = view.getUint32(off + 18, true), nameLen = view.getUint16(off + 26, true), extra = view.getUint16(off + 28, true), start = off + 30 + nameLen + extra
        const name = dec.decode(new Uint8Array(buf, off + 30, nameLen)); if (name === 'word/document.xml') {
          const data = new Uint8Array(buf, start, size)
          let xmlBytes
          if (method === 0) xmlBytes = data
          else if (method === 8) { if (typeof DecompressionStream === 'undefined') throw new Error('当前渲染器不支持 DOCX 解压'); const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')); xmlBytes = new Uint8Array(await new Response(stream).arrayBuffer()) }
          else throw new Error('不支持的 DOCX 压缩格式')
          const xml = new DOMParser().parseFromString(new TextDecoder('utf-8').decode(xmlBytes), 'application/xml'); const nodes = Array.from(xml.getElementsByTagName('w:p')); const out = []
          for (const p of nodes) { const t = Array.from(p.getElementsByTagName('w:t')).map((x) => x.textContent || '').join(''); if (t.trim()) out.push(t.trim()) }
          return out.join('\n')
        }
        off = start + size
      }
      throw new Error('DOCX 中没有找到正文 word/document.xml')
    }
    async function fileToCorpusText(file) { const name = String(file.name || ''); const ext = (name.match(/\.[^.]+$/) || [''])[0].toLowerCase(); if (ext === '.docx') return { ext, text: await extractDocx(file) }; if (!TEXT_EXT.includes(ext)) throw new Error(`暂不支持 ${ext || '无扩展名'} 文件`); if (file.size > 4 * 1024 * 1024) throw new Error('单个文本文件请控制在 4MB 内'); return { ext, text: await file.text() } }
    function DafeiyuPanel({ onClose, ctx }) {
      const [session, setSession] = useState(() => readSession()); const [snap, setSnap] = useState(null); const [error, setError] = useState(''); const busy = useRef(false)
      const [localFiles, setLocalFiles] = useState([]); const [scanning, setScanning] = useState(false); const [imported, setImported] = useState({}); const [scanInfo, setScanInfo] = useState('')
      const [writingRecords, setWritingRecords] = useState([]); const [writingSelected, setWritingSelected] = useState(() => new Set()); const [writingInfo, setWritingInfo] = useState('')
      const reload = async (silent) => { try { const next = await invoke('brain_bootstrap'); setSnap(next); setError('') } catch (e) { if (!silent) setError(`同步失败：${String(e.message || e)}`) } }
      const scanLocal = async () => {
        if (scanning) return; setScanning(true); setScanInfo('')
        try {
          const wf = ctx && ctx.remote && ctx.remote.workspaceFiles; if (!wf || typeof wf.search !== 'function') throw new Error('当前 DSH 未提供 workspaceFiles 服务')
          let snapSessions; try { snapSessions = ctx.sessions.list.getSnapshot() } catch { snapSessions = null }
          const ids = (snapSessions && Array.isArray(snapSessions.ids) ? snapSessions.ids : []).filter((id) => snapSessions.byId && snapSessions.byId[id] && snapSessions.byId[id].cwd).slice(0, 16)
          const map = new Map(); const skip = /(^|\/)(node_modules|\.git|dist|build|coverage|\.next|__pycache__)(\/|$)|(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/i
          for (const id of ids) {
            for (const ext of ['.md', '.txt', '.json', '.csv', '.py', '.ts', '.tsx', '.js']) {
              const abort = new AbortController(); const timer = setTimeout(() => abort.abort(), 7000)
              try {
                const result = await wf.search(id, { query: ext, excludedPaths: [], includeHidden: false, respectGitignore: false }, abort.signal)
                const matches = result && result.ok && result.value && Array.isArray(result.value.matches) ? result.value.matches : []
                for (const m of matches) {
                  if (!m || m.type !== 'file' || !TEXT_EXT.some((e) => String(m.path || '').toLowerCase().endsWith(e)) || skip.test(m.path)) continue
                  const key = m.path; if (!map.has(key)) map.set(key, { sessionId: id, path: m.path, name: String(m.path).split('/').pop() || m.path, ext: TEXT_EXT.find((e) => String(m.path).toLowerCase().endsWith(e)), cwd: snapSessions.byId[id].cwd })
                }
              } catch { /* 单个工作区不可读时继续其他工作区 */ } finally { clearTimeout(timer) }
            }
          }
          const files = Array.from(map.values()).slice(0, 160); setLocalFiles(files); setScanInfo(`扫描 ${ids.length} 个工作区，发现 ${files.length} 个可导入文本文件`)
        } catch (e) { setScanInfo(`检测失败：${String(e.message || e)}`) } finally { setScanning(false) }
      }
      const importLocal = async (file) => {
        const wf = ctx && ctx.remote && ctx.remote.workspaceFiles; if (!wf || typeof wf.readBytes !== 'function') throw new Error('当前 DSH 无法读取工作区文件')
        const abort = new AbortController(); const timer = setTimeout(() => abort.abort(), 12000)
        try {
          const result = await wf.readBytes(file.sessionId, file.path, {}, abort.signal)
          if (!result || !result.ok || !result.value || !result.value.data) throw new Error('文件读取失败或超出限制')
          const raw = result.value.data instanceof Uint8Array ? result.value.data : new Uint8Array(result.value.data)
          const text = new TextDecoder().decode(raw).slice(0, 80000)
          if (!text.trim()) throw new Error('文件内容为空')
          await invoke('corpus_save', { title: file.name.slice(0, 150), kind: file.ext === '.md' || file.ext === '.txt' ? 'note' : 'excerpt', tags: ['DSH导入', file.ext.replace('.', '')], content: text, source_name: (file.cwd ? file.cwd + '/' : '') + file.path })
          setImported((old) => ({ ...old, [file.path]: true })); await reload(true)
        } finally { clearTimeout(timer) }
      }
      useEffect(() => { if (!session) return; void reload(); const t = setInterval(() => void reload(true), 5000); return () => clearInterval(t) }, [session])
      useEffect(() => { if (!session) return; const refreshLocal = () => { const recs = readWritingRecords(); setWritingRecords(recs); setWritingSelected((old) => new Set(Array.from(old).filter((id) => recs.some((r) => r.id === id)))) }; refreshLocal(); const t = setInterval(refreshLocal, 3000); window.addEventListener('wcorpus:changed', refreshLocal); return () => { clearInterval(t); window.removeEventListener('wcorpus:changed', refreshLocal) } }, [session])
      const importWriting = async () => {
        if (scanning || !writingSelected.size) return; setScanning(true); setError(''); let added = 0, updated = 0, skipped = 0; const failed = []
        try {
          const latest = await invoke('brain_bootstrap'); const cloud = latest.corpus || []
          for (const rec of writingRecords.filter((r) => writingSelected.has(r.id))) {
            try {
              const sourceKey = 'local-writing-corpus://' + rec.id; const existing = cloud.find((d) => d.source_name === sourceKey); const stamp = String(rec.updatedAt || '')
              if (existing && existing.metadata && existing.metadata.updatedAt === stamp && String(existing.content || '').trim() && existing.content !== '（离线记录正文为空）') { skipped++; continue }
              const tags = ['我的写作语料库', rec.type || '未分类', rec.usage || '不引用', ...(Array.isArray(rec.genres) ? rec.genres : []), ...(Array.isArray(rec.tags) ? rec.tags : [])].filter(Boolean).slice(0, 16)
              const bodyText = await hydrateWritingContent(rec, ctx)
              await invoke('corpus_save', { id: existing ? existing.id : undefined, title: String(rec.title || '未命名').slice(0, 150), kind: writingKind(rec), tags, content: bodyText, source_name: sourceKey, metadata: { origin: 'dsh-writing-corpus', localId: rec.id, type: rec.type || '', usage: rec.usage || '', source: rec.source || '', genres: rec.genres || [], tags: rec.tags || [], substance: rec.substance || '', notes: rec.notes || '', updatedAt: stamp } })
              if (existing) updated++; else added++
            } catch (e) { failed.push(`${rec.title}：${String(e.message || e)}`) }
          }
          await reload(true); setWritingInfo(`本次手动导入：新增 ${added}，更新 ${updated}，未变化跳过 ${skipped}${failed.length ? `，失败 ${failed.length}` : ''}。本机离线原件保持不变。`); if (failed.length) setError(`写作语料库部分失败：${failed.slice(0, 3).join('；')}`)
        } catch (e) { setError(`导入写作语料库失败：${String(e.message || e)}`) } finally { setScanning(false) }
      }
      const uploadDropped = async (files) => {
        if (scanning || !files || !files.length) return; setScanning(true); setError(''); let ok = 0; const failed = []
        for (const file of files.slice(0, 40)) {
          try {
            const { ext, text } = await fileToCorpusText(file); if (!text.trim()) throw new Error('未提取到正文')
            await invoke('corpus_save', { title: String(file.name || '未命名').replace(/\.[^.]+$/, '').slice(0, 150), kind: ext === '.docx' || ext === '.md' || ext === '.txt' ? 'note' : 'excerpt', tags: ['拖拽上传', ext.replace('.', '') || 'text'], content: text.trim().slice(0, 80000), source_name: file.name || '' }); ok++
          } catch (e) { failed.push(`${file.name}：${String(e.message || e)}`) }
        }
        await reload(true); setScanInfo(`本次导入 ${ok} 份语料${failed.length ? `，${failed.length} 份未导入` : ''}；已同步到网站脑图。`); if (failed.length) setError(`部分文件未导入：${failed.slice(0, 3).join('；')}`); setScanning(false)
      }
      useEffect(() => { if (!session) { setLocalFiles([]); setScanInfo('') } }, [session])
      if (!session) return h(PopupFrame, { onClose }, h(Login, { onDone: () => setSession(readSession()) }))
      return h(PopupFrame, { onClose }, h(Body, { snap, reload: () => reload(false), error, session, scanning, scanInfo, uploadDropped, writingRecords, writingSelected, writingInfo, importWriting, toggleWriting: (id) => setWritingSelected((old) => { const next = new Set(old); next.has(id) ? next.delete(id) : next.add(id); return next }), selectAllWriting: () => setWritingSelected((old) => old.size === writingRecords.length ? new Set() : new Set(writingRecords.map((r) => r.id))) }))
    }
    function Icon({ size = 18 }) { return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }, h('path', { d: 'M12 4c-4.8 0-8 3-8 7 0 3.1 1.7 5.2 4 6.3V21l3-2h1c4.8 0 8-3 8-7s-3.2-8-8-8Z' }), h('circle', { cx: 8.5, cy: 11, r: .7, fill: 'currentColor' }), h('path', { d: 'M14 9c1 .8 1 3.2 0 4M17 8c2 1.8 2 4.2 0 6' })) }
    const plugin = { inject: ['slots', 'layout', 'sessions', 'remote', 'remote.workspaceFiles'], apply(ctx) {
      function Shell() { return h(DafeiyuPanel, { ctx, onClose: () => { try { ctx.layout.selectPanel(null) } catch {} } }) }
      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({ name: 'sidebar.panellist', id: PANEL_ID, order: 2, label: () => '大肥鱼' }, Icon))
      ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID }, Shell))
      ctx.effect(() => { const t = setInterval(() => void backgroundAutoTick(), 6500); return () => clearInterval(t) }, 'dafeiyu: background autonomous plan ticker')
      ctx.effect(() => () => { try { const info = ctx.layout && ctx.layout.panelInfo && ctx.layout.panelInfo.getSnapshot(); if (info && info.activePanelId === PANEL_ID) ctx.layout.selectPanel(null) } catch {} }, 'dafeiyu: release modal selection')
    } }
    return plugin
  },
})
