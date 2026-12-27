import { useMemo, useState } from 'react';
import { BookOpenCheck, CheckCircle2, Eye, EyeOff, FileText, GraduationCap, RefreshCw, Sparkles, Target, XCircle } from 'lucide-react';
import { GAOFA_PACK as PACK, type GaofaQuestion } from '../lib/gaofaExamPack';
import { gradeGaofaQuestions, summarizeGrades } from '../lib/gaofaGrading';

const ANSWER_KEY = 'dafeiyu.gaofa.answers.v1';
const SUBMIT_KEY = 'dafeiyu.gaofa.submitted.v1';
type TabKey = 'objective' | 'frzh' | 'zhfr' | 'read' | 'guide';
const TABS: { id: TabKey; label: string; sub: string }[] = [
  { id: 'objective', label: '客观题 · 35 分', sub: '35 题自动判分' },
  { id: 'frzh', label: '法译汉 · 20 分', sub: '10 句 · 对照自评' },
  { id: 'zhfr', label: '汉译法 · 20 分', sub: '10 句 · 指定表达' },
  { id: 'read', label: '阅读 · 25 分', sub: '2 篇 · 对照自评' },
  { id: 'guide', label: '题型与依据', sub: '分值表 · 证据边界' },
];
const TYPE_SECTIONS: { type: string; title: string; tip: string }[] = [
  { type: '复合名词复数', title: '1. 复合名词复数 · 10 题 × 1 分', tip: '写出下列复合名词的复数形式，可带冠词；10 道题全部自动判分。' },
  { type: '选词填空', title: '2. 选词填空 · 5 题 × 1 分', tip: '从词库中选出合适的词填入空格，每空一词，注意词形与句意。' },
  { type: 'Ne 赘或否', title: '3. Ne（赘或否）· 10 题 × 1 分', tip: '判断句中 ne 是否具有否定意义；注意 ne…que、比较从句、avant que 等干扰。' },
  { type: '时态填空', title: '4. 时态填空 · 10 题 × 1 分', tip: '用括号内动词的适当形式填空；必考先将来时（futur antérieur）。' },
];

function loadAnswers(): Record<string, string> {
  try {
    const raw = localStorage.getItem(ANSWER_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}
function loadSubmitted(): string {
  try { return localStorage.getItem(SUBMIT_KEY) ?? ''; } catch { return ''; }
}

function QuestionCard({ q, index, answer, disabled, row, onChange }: {
  q: GaofaQuestion; index: number; answer: string; disabled: boolean;
  row?: ReturnType<typeof gradeGaofaQuestions>[number]; onChange: (id: string, value: string) => void;
}) {
  const isChoice = q.answerMode === 'choice' && Array.isArray(q.options);
  return (
    <div className="rounded-2xl border border-borderSoft bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="text-xs font-extrabold text-deepBlue">Q{index} · {q.type}</div>
        <div className="flex items-center gap-1.5 text-[10px] font-bold">
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-700">{q.maxScore} 分</span>
          {row && <span className={`rounded-full px-2 py-0.5 ${row.verdict === 'correct' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>{row.score}/{row.maxScore}</span>}
        </div>
      </div>
      <p className="mt-2 whitespace-pre-wrap text-sm font-bold leading-relaxed text-deepBlue">{q.prompt}</p>
      {q.sourceText && !isChoice && <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3 font-serif text-sm leading-loose text-slate-800">{q.sourceText}</div>}
      {isChoice && q.sourceText && <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3 font-serif text-sm leading-relaxed text-slate-800">{q.sourceText}</div>}
      {q.wordBank && q.wordBank.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="font-bold text-slate-500">词库：</span>
          {q.wordBank.map((w) => <span key={w} className="rounded-lg bg-amber-50 px-2 py-1 font-semibold text-amber-800">{w}</span>)}
        </div>
      )}
      {isChoice ? (
        <div className="mt-3 space-y-2">
          {q.options!.map((opt, i) => (
            <label key={i} className={`flex cursor-pointer gap-2 rounded-xl border px-3 py-2 text-sm ${answer === String(i) ? 'border-indigo-400 bg-indigo-50' : 'border-borderSoft hover:bg-slate-50'} ${disabled ? 'cursor-default' : ''}`}>
              <input type="radio" disabled={disabled} name={`gaofa-${q.id}`} checked={answer === String(i)} onChange={() => onChange(q.id, String(i))} />
              <span><b className="mr-2 text-indigo-500">{String.fromCharCode(65 + i)}</b>{opt}</span>
            </label>
          ))}
        </div>
      ) : (
        <input
          type="text" disabled={disabled} value={answer} onChange={(e) => onChange(q.id, e.target.value)}
          placeholder="在此输入答案（大小写、重音与首尾冠词不影响判分）"
          className="mt-3 w-full rounded-xl border border-borderSoft bg-slate-50 px-3 py-2.5 text-sm font-semibold text-deepBlue outline-none focus:border-indigo-400 focus:bg-white disabled:opacity-70"
        />
      )}
      {row && disabled && (
        <div className={`mt-2 rounded-xl px-3 py-2 text-[11px] font-bold ${row.verdict === 'correct' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
          {row.verdict === 'correct' ? '✓ 回答正确' : `✗ ${row.feedback}`}
          <div className="mt-1 font-medium text-slate-600">{q.reference}</div>
        </div>
      )}
    </div>
  );
}

export default function GaofaOfflineExam() {
  const [answers, setAnswers] = useState<Record<string, string>>(loadAnswers);
  const [submittedAt, setSubmittedAt] = useState<string>(loadSubmitted);
  const [tab, setTab] = useState<TabKey>('objective');
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [error, setError] = useState('');

  const objectiveQuestions = useMemo(() => PACK.questions.filter((q) => q.answerMode !== 'subjective'), []);
  const rows = useMemo(() => gradeGaofaQuestions(objectiveQuestions, answers), [objectiveQuestions, answers]);
  const summary = useMemo(() => summarizeGrades(rows), [rows]);
  const rowById = useMemo(() => new Map(rows.map((r) => [r.questionId, r])), [rows]);
  const submitted = Boolean(submittedAt);
  const answeredCount = Object.values(answers).filter((v) => v.trim()).length;

  const updateAnswer = (id: string, value: string) => {
    if (submitted) return;
    const next = { ...answers, [id]: value };
    setAnswers(next);
    setError('');
    try { localStorage.setItem(ANSWER_KEY, JSON.stringify(next)); } catch { /* 本机存储不可用时仍可作答 */ }
  };
  const submit = () => {
    if (!answeredCount) { setError('请先至少作答一题，再交卷判分。'); return; }
    const now = new Date().toISOString();
    setSubmittedAt(now); setError('');
    try { localStorage.setItem(SUBMIT_KEY, now); } catch { /* ignore */ }
  };
  const reset = () => {
    if (!window.confirm('清空本卷已填写的答案、自评记录与判分结果？')) return;
    setAnswers({}); setSubmittedAt(''); setRevealed({}); setError('');
    try { localStorage.removeItem(ANSWER_KEY); localStorage.removeItem(SUBMIT_KEY); } catch { /* ignore */ }
  };
  const toggleReveal = (id: string) => setRevealed((old) => ({ ...old, [id]: !old[id] }));

  const SubjectiveList = ({ list, start }: { list: GaofaQuestion[]; start: number }) => (
    <div className="space-y-4">
      {list.map((q, i) => {
        const showRef = submitted || Boolean(revealed[q.id]);
        return (
          <div key={q.id} className="rounded-2xl border border-borderSoft bg-white p-4 shadow-sm md:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="text-xs font-extrabold text-deepBlue">Q{start + i} · {q.type}</div>
              <div className="flex items-center gap-1.5 text-[10px] font-bold">
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-700">{q.maxScore} 分</span>
                <span className="rounded-full bg-violet-50 px-2 py-0.5 text-violet-700">{PACK.knowledgePoints.find((k) => k.id === q.knowledgePointId)?.title ?? '综合'}</span>
              </div>
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm font-bold leading-relaxed text-deepBlue">{q.prompt}</p>
            {q.hint && <div className="mt-2 inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">{q.hint}</div>}
            {q.sourceText && <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 font-serif text-sm leading-loose text-slate-800">{q.sourceText}</div>}
            <textarea
              disabled={submitted} value={answers[q.id] ?? ''} onChange={(e) => updateAnswer(q.id, e.target.value)}
              placeholder="在这里作答（草稿自动保存在本机浏览器）" rows={q.type === '阅读理解' ? 5 : 3}
              className="mt-3 w-full rounded-xl border border-borderSoft bg-white px-3 py-2.5 text-sm leading-relaxed text-deepBlue outline-none focus:border-indigo-400 disabled:bg-slate-50 disabled:opacity-80"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <div className="text-[10px] text-textLight">出处：{q.sourceRef}</div>
              <button onClick={() => toggleReveal(q.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-[11px] font-extrabold text-indigo-700 hover:bg-indigo-100">
                {showRef ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}{showRef ? '收起参考答案' : '查看参考译文 / 答案与给分点'}
              </button>
            </div>
            {showRef && (
              <div className="mt-3 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-3">
                <div className="text-[11px] font-extrabold tracking-wide text-emerald-700">参考答案 · 对照自评</div>
                <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">{q.reference}</p>
                <ul className="mt-2 space-y-1 text-[11px] leading-relaxed text-slate-600">{q.rubric.map((r, idx) => <li key={idx}>· {r}</li>)}</ul>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  const frzh = PACK.questions.filter((q) => q.type === '法译汉');
  const zhfr = PACK.questions.filter((q) => q.type === '汉译法');
  const reading = PACK.questions.filter((q) => q.type === '阅读理解');

  return (
    <section className="space-y-5">
      <div className="relative overflow-hidden rounded-3xl border border-amber-200 bg-gradient-to-br from-[#071426] via-[#122447] to-[#3a2608] p-5 text-white shadow-xl md:p-7">
        <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-amber-400/20 blur-3xl" />
        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold text-amber-200"><GraduationCap className="h-3.5 w-3.5" /> 高级法语期末考试 · 全真模拟</div>
          <h3 className="mt-3 text-2xl font-black tracking-tight md:text-3xl">按最新考纲重排：7 类题型 · 57 题 · 100 分</h3>
          <p className="mt-2 max-w-3xl text-xs leading-relaxed text-indigo-100/80">命题依据《高法期末考试复习题型.docx》，教材为《法语综合教程4（第二版）学生用书》。客观题 35 分本地自动判分；翻译与阅读 65 分提供参考译文、答案与给分点，对照自评。</p>
          <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-bold">
            <span className="rounded-full bg-white/10 px-3 py-1.5 text-cyan-100">B4L4 词汇 + L2 ne + L4 复合名词</span>
            <span className="rounded-full bg-white/10 px-3 py-1.5 text-cyan-100">时态填空必考先将来时</span>
            <span className="rounded-full bg-white/10 px-3 py-1.5 text-cyan-100">汉译法：第四册 L1–L3 课后真实原句</span>
            <span className="rounded-full bg-white/10 px-3 py-1.5 text-cyan-100">建议用时 120 分钟</span>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2 md:grid-cols-4">
            <div className="rounded-2xl bg-white/[.06] px-3 py-2.5"><div className="text-[10px] text-indigo-200/60">客观题自动得分</div><div className="text-xl font-black">{submitted ? `${summary.earned} / ${summary.total}` : `— / ${summary.total}`}</div></div>
            <div className="rounded-2xl bg-white/[.06] px-3 py-2.5"><div className="text-[10px] text-indigo-200/60">客观题答对</div><div className="text-xl font-black text-emerald-300">{submitted ? `${summary.correct} / ${summary.graded}` : '—'}</div></div>
            <div className="rounded-2xl bg-white/[.06] px-3 py-2.5"><div className="text-[10px] text-indigo-200/60">主观题（对照自评）</div><div className="text-xl font-black text-amber-300">65 分</div></div>
            <div className="rounded-2xl bg-white/[.06] px-3 py-2.5"><div className="text-[10px] text-indigo-200/60">已作答</div><div className="text-xl font-black">{answeredCount} / {PACK.questions.length}</div></div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button onClick={submit} disabled={submitted} className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 text-sm font-extrabold text-emerald-950 shadow-lg hover:bg-emerald-300 disabled:cursor-default disabled:opacity-50">
              {submitted ? <CheckCircle2 className="h-4 w-4" /> : <Target className="h-4 w-4" />}{submitted ? `已交卷 · 客观题 ${summary.earned}/${summary.total}` : '交卷并判客观题'}
            </button>
            <button onClick={reset} className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-xs font-bold text-white hover:bg-white/20"><RefreshCw className="h-3.5 w-3.5" />重新作答</button>
            {submittedAt && <span className="text-[11px] text-indigo-100/70">交卷时间：{new Date(submittedAt).toLocaleString('zh-CN')}</span>}
          </div>
          {error && <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-rose-500/20 px-3 py-2 text-xs font-bold text-rose-100"><XCircle className="h-4 w-4" />{error}</div>}
        </div>
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-[11px] leading-relaxed text-amber-900">
        <b>离线冲刺模式：</b>作答与判分只保存在本机浏览器，不上传云端。若你已登录云端但页面显示本地演示，说明云端数据接口暂不可用（当前 Supabase 项目因出口流量超额返回 402）；本页仍可完整使用，云端恢复后也会同步上新备考目标与题库。
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`rounded-2xl border px-4 py-2.5 text-left transition ${tab === t.id ? 'border-indigo-400 bg-indigo-50 shadow-sm' : 'border-borderSoft bg-white hover:border-indigo-200'}`}>
            <div className={`text-xs font-extrabold ${tab === t.id ? 'text-indigo-700' : 'text-deepBlue'}`}>{t.label}</div>
            <div className="mt-0.5 text-[10px] text-textLight">{t.sub}</div>
          </button>
        ))}
      </div>

      {tab === 'objective' && (
        <div className="space-y-5">
          {submitted && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs leading-relaxed text-emerald-900">
              <b>客观题已自动判分：{summary.earned} / {summary.total} 分，答对 {summary.correct} / {summary.graded} 题。</b> 错题下方已展开正确答案与解析。主观题（法译汉 20 + 汉译法 20 + 阅读 25 = 65 分）请切换到对应栏目，对照参考译文与给分点自评。
            </div>
          )}
          {TYPE_SECTIONS.map((sec) => {
            const list = objectiveQuestions.filter((q) => q.type === sec.type);
            return (
              <div key={sec.type} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-base font-black text-deepBlue">{sec.title}</h4>
                  <span className="text-[11px] text-textLight">{sec.tip}</span>
                </div>
                <div className="grid gap-3 xl:grid-cols-2">
                  {list.map((q) => {
                    const n = objectiveQuestions.findIndex((x) => x.id === q.id) + 1;
                    return <QuestionCard key={q.id} q={q} index={n} answer={answers[q.id] ?? ''} disabled={submitted} row={rowById.get(q.id)} onChange={updateAnswer} />;
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {tab === 'frzh' && <div className="space-y-3"><div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 px-4 py-3 text-[11px] leading-relaxed text-indigo-900">法译汉：10 句 × 2 分。先抓主干、理清修饰与逻辑，再按汉语习惯表达。先自己翻译，再展开参考译文与给分点对照自评。</div><SubjectiveList list={frzh} start={36} /></div>}
      {tab === 'zhfr' && <div className="space-y-3"><div className="rounded-2xl border border-amber-100 bg-amber-50/70 px-4 py-3 text-[11px] leading-relaxed text-amber-900">汉译法：10 句 × 2 分，选自《法语综合教程4》第1–3课课后汉译法原句。考纲原文范围为“第三册第8课到第四册第3课”；目前仅收到第四册 PDF，题库已覆盖第四册 L1–L3 的 10 句真实课后句，<b>第三册第8–14课原文未提供，未编造</b>。参考译文为练习用译文，非教材唯一标准答案。</div><SubjectiveList list={zhfr} start={46} /></div>}
      {tab === 'read' && <div className="space-y-3"><div className="rounded-2xl border border-violet-100 bg-violet-50/60 px-4 py-3 text-[11px] leading-relaxed text-violet-900">阅读理解：2 篇 × 12.5 分。两篇为按本学期阅读题型编写的原创练习短文（非教材原文），可用法语或中文作答；交卷后或点击按钮查看参考答案与给分点。</div><SubjectiveList list={reading} start={56} /></div>}
      {tab === 'guide' && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-borderSoft bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-extrabold tracking-widest text-indigo-600"><FileText className="h-4 w-4" />EXAM BLUEPRINT · 题型与分值（来自题型文档）</div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead><tr className="border-b border-borderSoft text-[11px] text-textLight"><th className="px-2 py-2">部分</th><th className="px-2 py-2">题型</th><th className="px-2 py-2">题数 / 分值</th><th className="px-2 py-2">作答形式</th><th className="px-2 py-2">复习落点</th></tr></thead>
                <tbody>
                  {PACK.guide.flatMap((part) => part.items.map((it) => (
                    <tr key={it.no} className="border-b border-slate-100 last:border-0">
                      <td className="px-2 py-2 font-bold text-indigo-700">{part.part}</td>
                      <td className="px-2 py-2 font-extrabold text-deepBlue">{it.no}. {it.type}</td>
                      <td className="px-2 py-2">{it.count} 题 · {it.score} 分</td>
                      <td className="px-2 py-2">{it.form}</td>
                      <td className="px-2 py-2 text-slate-600">{it.focus}</td>
                    </tr>
                  )))}
                  <tr className="bg-slate-50 font-extrabold text-deepBlue"><td className="px-2 py-2" colSpan={2}>合计</td><td className="px-2 py-2">57 题 · 100 分</td><td className="px-2 py-2" colSpan={2}>客观 35 分自动判分 · 主观 65 分对照自评</td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="rounded-3xl border border-borderSoft bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-extrabold tracking-widest text-emerald-600"><Sparkles className="h-4 w-4" />EVIDENCE & BOUNDARIES · 依据与边界</div>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-700">{PACK.evidenceNotes.map((n, i) => <li key={i} className="flex gap-2"><span className="text-emerald-500">◆</span><span>{n}</span></li>)}</ul>
            <details className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-extrabold text-slate-700"><BookOpenCheck className="h-3.5 w-3.5" />查看 10 个知识点与教材定位</summary>
              <div className="mt-3 grid gap-2 md:grid-cols-2">
                {PACK.knowledgePoints.map((kp) => (
                  <div key={kp.id} className="rounded-xl border border-slate-200 bg-white p-3">
                    <div className="text-xs font-extrabold text-deepBlue">{kp.title} <span className="ml-1 rounded bg-violet-50 px-1.5 py-0.5 text-[9px] text-violet-700">{kp.module.toUpperCase()}</span></div>
                    <div className="mt-1 text-[11px] leading-relaxed text-slate-600">{kp.summary}</div>
                    <div className="mt-1 text-[10px] text-slate-400">{kp.sourcePage ? `教材 printed p.${kp.sourcePage}` : '原创练习短文'} · 原句：{kp.evidenceQuote.slice(0, 80)}</div>
                  </div>
                ))}
              </div>
            </details>
          </div>
        </div>
      )}
    </section>
  );
}
