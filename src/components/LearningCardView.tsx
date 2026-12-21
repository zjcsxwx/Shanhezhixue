import type { LearningCard } from '../lib/butlerTypes';

/** 易错点速懂卡：先大白话，再用对比表和步骤图帮助迁移；全部从已保存的评分反馈读取。 */
export default function LearningCardView({ card }: { card: LearningCard }) {
  return <article className="mt-3 overflow-hidden rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 via-white to-amber-50/70 shadow-sm">
    <div className="border-b border-violet-100 px-3.5 py-2.5"><div className="text-[10px] font-extrabold tracking-widest text-violet-600">速懂卡 · 把易错点讲成人话</div><h5 className="mt-0.5 text-sm font-black text-deepBlue">{card.knowledge_point}</h5></div>
    <div className="space-y-3 p-3.5">
      <div><div className="text-[10px] font-extrabold text-violet-700">先听大白话</div><p className="mt-1 text-xs leading-relaxed text-slate-700">{card.plain_explanation}</p></div>
      {card.table && card.table.rows.length > 0 && <div><div className="mb-1.5 text-[10px] font-extrabold text-sky-700">一眼看懂对比表</div><div className="overflow-x-auto rounded-xl border border-sky-100 bg-white"><table className="w-full min-w-[420px] border-collapse text-left text-[11px]"><thead><tr className="bg-sky-50 text-sky-900">{card.table.columns.map((c, i) => <th key={i} className="border-b border-sky-100 px-2.5 py-2 font-extrabold">{c}</th>)}</tr></thead><tbody>{card.table.rows.map((row, ri) => <tr key={ri} className="border-b border-slate-100 last:border-0">{row.map((cell, ci) => <td key={ci} className={`px-2.5 py-2 align-top leading-relaxed ${ci === 1 ? 'bg-rose-50/60 text-rose-800' : ci === 2 ? 'bg-emerald-50/60 text-emerald-800' : 'text-slate-700'}`}>{cell}</td>)}</tr>)}</tbody></table></div></div>}
      {card.diagram_steps && card.diagram_steps.length > 0 && <div><div className="mb-1.5 text-[10px] font-extrabold text-indigo-700">照着走的做题路线图</div><div className="flex flex-wrap items-center gap-1.5">{card.diagram_steps.map((step, i) => <div key={i} className="flex items-center gap-1.5"><span className="inline-flex max-w-[220px] items-center gap-1.5 rounded-xl border border-indigo-100 bg-white px-2.5 py-1.5 text-[11px] font-bold leading-snug text-indigo-900"><b className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-[9px] text-white">{i + 1}</b>{step}</span>{i < card.diagram_steps!.length - 1 && <span className="font-black text-indigo-300">→</span>}</div>)}</div></div>}
      {card.mini_example && <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-950"><b>短例子：</b>{card.mini_example}</div>}
      {card.memory_tip && <div className="flex gap-2 rounded-xl bg-deepBlue px-3 py-2.5 text-[11px] leading-relaxed text-white"><span className="shrink-0 font-black text-amber-300">记忆口诀</span><span>{card.memory_tip}</span></div>}
    </div>
  </article>;
}
