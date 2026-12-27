import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, AlertTriangle, ArrowLeft, BookOpen, Brain, CheckCircle, Clock, Download, ExternalLink,
  FileText, Fish, Gauge, Link2, ListChecks, Lock, MessageCircle, Pause, Play, Plus, RefreshCw,
  Save, Send, ShieldCheck, Sparkles, Trash2, Unlock, Video, Wallet, X,
} from 'lucide-react';
import { useSession } from '../context/SessionContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import BrainWorkspace from '../components/BrainWorkspace';
import StudyNudge from '../components/StudyNudge';
import BiliAutopilotPanel from '../components/BiliAutopilotPanel';
import BiliDiscoveryCandidates from '../components/BiliDiscoveryCandidates';
import LearningCardView from '../components/LearningCardView';
import ExamStudio from '../components/ExamStudio';
import { addMemoryCloud, bootstrapButlerCloud, commandButlerCloud, decideButlerCloud, deleteMemoryCloud, nodeRegisterCloud, recordFeedbackCloud, refreshLearningCloud, requestResourcePublishCloud, resourceStatusCloud, submitPracticeCloud, syncStudyTasksCloud, updateMemoryCloud, updatePersonaCloud } from '../api/butlerCloud';
import { brainBootstrapCloud, planTickCloud } from '../api/brainCloud';
import {
  addEvent, formatClock, formatTokens, generateDailyBundle, handleButlerCommand, newId,
  resolveApproval, submitPractice, updateMemory,
} from '../lib/butlerEngine';
import { createInitialButlerState } from '../lib/butlerSeed';
import {
  EVENT_META, MODULE_META,
  type ButlerEvent, type ButlerMemory, type ButlerResource, type ButlerState, type ButlerTab,
  type LearningModule, type MemoryType,
} from '../lib/butlerTypes';

const STORAGE_KEY = 'shanhe.dafeiyu.second-brain.v1';

const TABS: { id: ButlerTab; label: string; icon: typeof Fish }[] = [
  { id: 'overview', label: '今日学伴', icon: Sparkles },
  { id: 'activity', label: '实时记录', icon: Activity },
  { id: 'resources', label: '学习资源', icon: BookOpen },
  { id: 'practice', label: '练习与试卷', icon: ListChecks },
  { id: 'chat', label: '对话指令', icon: MessageCircle },
  { id: 'brain', label: '脑图与计划', icon: Brain },
  { id: 'memory', label: '人格与记忆', icon: Brain },
  { id: 'connections', label: '账号与节点', icon: Link2 },
  { id: 'governance', label: '预算与安全', icon: ShieldCheck },
];

const MEMORY_LABEL: Record<MemoryType, string> = {
  preference: '偏好',
  learning: '学习',
  event: '事件',
  procedure: '程序',
};

function loadState(): ButlerState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ButlerState;
      if (parsed?.version === 1 && Array.isArray(parsed.resources) && Array.isArray(parsed.events)) return parsed;
    }
  } catch {
    // 本地存储不可用时退回内存中的演示状态
  }
  return createInitialButlerState();
}

function cloneState(state: ButlerState): ButlerState {
  return JSON.parse(JSON.stringify(state)) as ButlerState;
}

function pct(used: number, cap: number): number {
  return Math.max(0, Math.min(100, Math.round((used / Math.max(1, cap)) * 100)));
}

function eventIcon(kind: ButlerEvent['kind']) {
  if (kind === 'security') return ShieldCheck;
  if (kind === 'summary' || kind === 'memory') return Brain;
  if (kind === 'practice') return ListChecks;
  if (kind === 'collect') return Video;
  if (kind === 'billing') return Wallet;
  if (kind === 'chat') return MessageCircle;
  return CheckCircle;
}

function StatCard({ label, value, hint, icon: Icon, tone = 'text-accent' }: {
  label: string; value: string; hint: string; icon: typeof Fish; tone?: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-borderSoft p-4 md:p-5 shadow-soft">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs md:text-sm font-semibold text-textLight">{label}</span>
        <Icon className={`w-4 h-4 ${tone}`} />
      </div>
      <div className="text-2xl md:text-3xl font-extrabold tracking-tight text-textDark">{value}</div>
      <div className="text-[11px] md:text-xs text-textLight mt-1.5 leading-relaxed">{hint}</div>
    </div>
  );
}

export default function ButlerPage() {
  const { navigate } = useSession();
  const { user } = useAuth();
  const [state, setState] = useState<ButlerState>(loadState);
  const [cloudMode, setCloudMode] = useState(false);
  const [cloudError, setCloudError] = useState('');
  const [issuedNodeToken, setIssuedNodeToken] = useState('');
  const [nodeRegisterBusy, setNodeRegisterBusy] = useState(false);
  const [feedbackBusy, setFeedbackBusy] = useState('');
  const [feedbackDone, setFeedbackDone] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<ButlerTab>('overview');
  const [moduleFilter, setModuleFilter] = useState<LearningModule | 'all'>('all');
  const [selectedResource, setSelectedResource] = useState<ButlerResource | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [newMemory, setNewMemory] = useState('');
  const [capDraft, setCapDraft] = useState(String(state.budget.dailyCap));
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // 页面打开期间的轻量 conductor：刷新共享任务并推进已由主人启动的计划。关闭页面不假设仍在运行。
  useEffect(() => {
    if (!cloudMode) return; let stopped = false; let running = false;
    const conduct = async () => {
      if (running || stopped) return; running = true;
      try {
        await syncStudyTasksCloud();
        const snapshot = await brainBootstrapCloud(); let ticked = false;
        for (const plan of snapshot.plans.filter((p) => p.status === 'active')) {
          if (stopped) break;
          try { await planTickCloud(plan.id); ticked = true; } catch (e) { if (!(e instanceof Error && e.message.includes('plan_tick_busy'))) console.error('[page-conductor] plan tick failed', e instanceof Error ? e.message : 'unknown'); }
        }
        if (ticked && !stopped) await syncStudyTasksCloud();
      } catch (e) { console.error('[page-conductor] sync failed', e instanceof Error ? e.message : 'unknown'); } finally { running = false; }
    };
    void conduct(); const timer = window.setInterval(() => { void conduct(); }, 90_000);
    const refresh = () => { void conduct(); }; window.addEventListener('dafeiyu:study-task-changed', refresh);
    return () => { stopped = true; window.clearInterval(timer); window.removeEventListener('dafeiyu:study-task-changed', refresh); };
  }, [cloudMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // 无痕模式或配额不足时继续使用内存状态
    }
  }, [state]);

  async function reloadCloud() {
    const snapshot = await bootstrapButlerCloud();
    setState(snapshot.state);
    setCloudError('');
  }

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const snapshot = await bootstrapButlerCloud();
        if (cancelled) return;
        setState(snapshot.state);
        setCloudMode(true);
        setCloudError('');
      } catch (error) {
        if (!cancelled) setCloudError(error instanceof Error ? error.message : 'butler_cloud_unavailable');
      }
    })();
    return () => { cancelled = true; };
  }, [user]);

  useEffect(() => {
    if (!cloudMode || !user) return;
    const channel = supabase.channel(`butler-live-${user.id}`);
    for (const table of ['butler_events', 'butler_resources', 'butler_messages', 'butler_pending_approvals']) {
      channel.on('postgres_changes' as never, { event: '*', schema: 'public', table, filter: `owner_id=eq.${user.id}` } as never, () => { void reloadCloud().catch(() => undefined); });
    }
    channel.subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [cloudMode, user]);

  useEffect(() => {
    setCapDraft(String(state.budget.dailyCap));
  }, [state.budget.dailyCap]);

  useEffect(() => {
    if (tab === 'chat') chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [state.messages.length, tab]);

  const completed = useMemo(() => state.resources.filter((r) => r.status === 'done').length, [state.resources]);
  const dailyPct = pct(state.budget.dailyUsed, state.budget.dailyCap);
  const monthlyPct = pct(state.budget.monthlyUsed, state.budget.monthlyCap);
  const answered = state.practice.questions.filter((q) => (state.practice.attempts[q.id]?.answer ?? '').trim().length > 0).length;
  const visibleResources = moduleFilter === 'all' ? state.resources : state.resources.filter((r) => r.module === moduleFilter);

  const mutate = (fn: (draft: ButlerState) => void) => {
    setState((prev) => {
      const draft = cloneState(prev);
      fn(draft);
      return draft;
    });
  };

  const pushAssistant = (draft: ButlerState, content: string) => {
    draft.messages.push({ id: newId('msg'), role: 'assistant', content, at: new Date().toISOString() });
  };

  const togglePause = async () => {
    if (cloudMode) {
      try { await commandButlerCloud(state.paused ? '恢复自动任务' : '暂停所有自动检索和推送'); await reloadCloud(); }
      catch (error) { setCloudError(error instanceof Error ? error.message : 'cloud_command_failed'); }
      return;
    }
    mutate((draft) => {
      draft.paused = !draft.paused;
      addEvent(draft, {
        kind: draft.paused ? 'security' : 'system',
        title: draft.paused ? '主人从驾驶舱暂停自动任务' : '主人从驾驶舱恢复自动任务',
        detail: draft.paused ? '自动检索、总结与外部推送已暂停；对话、资源和练习仍可使用。' : '每日检索与总结任务恢复，仍受预算硬上限约束。',
        status: draft.paused ? 'warn' : 'ok',
      });
    });
  };

  const refreshBundle = async () => {
    if (cloudMode) {
      try { await refreshLearningCloud(); await reloadCloud(); }
      catch (error) { setCloudError(error instanceof Error ? error.message : 'cloud_refresh_failed'); }
      return;
    }
    mutate((draft) => {
      const result = generateDailyBundle(draft, 'manual');
      pushAssistant(draft, result.ok ? `今日学习包重新整理好了：${result.count} 条资源已核对，学习简报也更新啦。` : result.message);
    });
  };

  const sendChat = async (preset?: string) => {
    const text = (preset ?? chatInput).trim();
    if (!text) return;
    setChatInput('');
    if (cloudMode) {
      try {
        await commandButlerCloud(text);
        await reloadCloud();
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'cloud_command_failed';
        setCloudError(msg);
        mutate((draft) => {
          draft.messages.push({ id: newId('msg'), role: 'user', content: text, at: new Date().toISOString() });
          pushAssistant(draft, `云端内核这次没有应答（${msg}）。本肥鱼没有在本地偷改预算或权限，请稍后重试。`);
        });
      }
      setTab('chat');
      return;
    }
    mutate((draft) => {
      draft.messages.push({ id: newId('msg'), role: 'user', content: text, at: new Date().toISOString() });
      const result = handleButlerCommand(draft, text);
      pushAssistant(draft, result.reply);
    });
    setTab('chat');
  };

  const decide = async (id: string, approve: boolean) => {
    if (cloudMode) {
      try { await decideButlerCloud(id, approve); await reloadCloud(); }
      catch (error) { setCloudError(error instanceof Error ? error.message : 'cloud_decide_failed'); }
      return;
    }
    mutate((draft) => {
      const result = resolveApproval(draft, id, approve);
      pushAssistant(draft, result.message);
    });
  };

  const markResource = async (id: string, status: ButlerResource['status']) => {
    if (cloudMode) {
      try { await resourceStatusCloud(id, status === 'done' ? 'done' : status === 'saved' ? 'saved' : 'new'); await reloadCloud(); }
      catch (error) { setCloudError(error instanceof Error ? error.message : 'cloud_resource_failed'); }
      return;
    }
    mutate((draft) => {
    const target = draft.resources.find((r) => r.id === id);
    if (!target) return;
    target.status = status;
    addEvent(draft, {
      kind: status === 'done' ? 'practice' : 'system',
      title: status === 'done' ? `主人学完：${target.title}` : `主人收藏：${target.title}`,
      detail: status === 'done' ? '已记录完成；后续可把该主题作为已掌握证据，不再重复推荐同类低阶内容。' : '加入个人收藏，供后续复习与组卷引用。',
      status: 'ok',
      resourceId: target.id,
    });
    });
  };

  const setAnswer = (qid: string, answer: string) => mutate((draft) => {
    const old = draft.practice.attempts[qid];
    draft.practice.attempts[qid] = old
      ? { ...old, answer }
      : { answer, submittedAt: '', referenceSeen: false };
  });

  const handleSubmitPractice = async () => {
    if (answered < state.practice.questions.length) return;
    if (cloudMode) {
      try { await submitPracticeCloud(state.practice.attempts); await reloadCloud(); }
      catch (error) { setCloudError(error instanceof Error ? error.message : 'cloud_practice_failed'); }
      return;
    }
    mutate((draft) => {
      submitPractice(draft);
      pushAssistant(draft, '今日小练收到了。参考译文和量规已经展开，记得对照自己的修改理由，别只盯分数。');
    });
  };

  const savePersona = async () => {
    if (cloudMode) {
      try { const saved = await updatePersonaCloud(state.persona); await reloadCloud(); setState((s) => ({ ...s, persona: saved })); }
      catch (error) { setCloudError(error instanceof Error ? error.message : 'cloud_persona_failed'); }
      return;
    }
    mutate((draft) => {
      addEvent(draft, { kind: 'memory', title: '主人保存人格设置', detail: `当前人格：${draft.persona.name}；严谨度 ${draft.persona.rigor}；主动性 ${draft.persona.proactivity}。` });
      pushAssistant(draft, `人格设置已保存。以后本肥鱼还是${draft.persona.name}，称呼你「${draft.persona.address}」。`);
    });
  };

  const addMemory = async () => {
    const detail = newMemory.trim();
    if (detail.length < 3) return;
    setNewMemory('');
    if (cloudMode) {
      try { await addMemoryCloud(detail); await reloadCloud(); }
      catch (error) { setCloudError(error instanceof Error ? error.message : 'cloud_memory_add_failed'); }
      return;
    }
    mutate((draft) => {
      const m: ButlerMemory = {
        id: newId('mem'), type: 'preference', label: detail.slice(0, 22), detail,
        source: '主人在记忆页主动添加', confidence: 1, locked: false, createdAt: new Date().toISOString(),
      };
      draft.memories.unshift(m);
      addEvent(draft, { kind: 'memory', title: '主人添加记忆', detail: m.detail });
    });
  };

  const toggleMemoryLock = async (id: string) => {
    if (cloudMode) {
      const target = state.memories.find((m) => m.id === id);
      if (!target) return;
      try { await updateMemoryCloud(id, { locked: !target.locked }); await reloadCloud(); }
      catch (error) { setCloudError(error instanceof Error ? error.message : 'cloud_memory_update_failed'); }
      return;
    }
    mutate((draft) => {
    const m = draft.memories.find((item) => item.id === id);
    if (m) updateMemory(draft, id, { locked: !m.locked });
    });
  };

  const removeMemory = async (id: string) => {
    if (cloudMode) {
      try { await deleteMemoryCloud(id); await reloadCloud(); }
      catch (error) { setCloudError(error instanceof Error ? error.message : 'cloud_memory_delete_failed'); }
      return;
    }
    mutate((draft) => {
    const m = draft.memories.find((item) => item.id === id);
    if (!m || m.locked) return;
    draft.memories = draft.memories.filter((item) => item.id !== id);
    addEvent(draft, { kind: 'memory', title: '主人删除记忆', detail: `已删除「${m.label}」，后续检索不再召回。`, status: 'warn' });
    });
  };

  const applyCapDraft = () => {
    const amount = Number(capDraft.replace(/[,\s]/g, ''));
    if (!Number.isFinite(amount) || amount < 1_000) return;
    if (amount <= state.budget.dailyCap) {
      sendChat(`每天上限降到 ${amount}`);
    } else {
      sendChat(`把每日上限提高到 ${amount}`);
    }
  };

  const exportState = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `大肥鱼第二大脑-本地备份-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const registerLocalNode = async () => {
    if (!cloudMode || nodeRegisterBusy) return;
    setNodeRegisterBusy(true);
    try {
      const result = await nodeRegisterCloud('我的 B 站只读采集节点');
      setIssuedNodeToken(result.token);
      await reloadCloud();
    } catch (error) {
      setCloudError(error instanceof Error ? error.message : 'node_register_failed');
    } finally {
      setNodeRegisterBusy(false);
    }
  };

  const sendFeedback = async (messageId: string, excerpt: string, verdict: 'helpful' | 'too_direct' | 'too_vague' | 'off_tone' | 'wrong') => {
    if (!cloudMode || feedbackBusy) return;
    setFeedbackBusy(verdict);
    try {
      const saved = await recordFeedbackCloud({ verdict, messageId, excerpt });
      setFeedbackDone((prev) => ({ ...prev, [messageId]: saved.label }));
    } catch (error) {
      setCloudError(error instanceof Error ? error.message : 'feedback_failed');
    } finally {
      setFeedbackBusy('');
    }
  };

  const resetDemo = () => {
    if (!window.confirm('恢复为大肥鱼演示数据？当前本地记忆、预算与练习记录会被重置。')) return;
    const fresh = createInitialButlerState();
    setState(fresh);
    setTab('overview');
  };

return (
<div className="min-h-screen bg-bgLight text-textDark pb-16">
<StudyNudge cloudMode={cloudMode} onOpen={(task) => { if (task.task_kind === 'exam_paper' || task.task_kind === 'micro_drill' || task.task_kind === 'recall') { setTab('practice'); window.setTimeout(() => { if (task.linked_type === 'paper' && task.linked_id) window.dispatchEvent(new CustomEvent('dafeiyu:open-paper', { detail: task.linked_id })); else window.setTimeout(() => document.getElementById('exam-paper-lab')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120); }, 160); } else if (task.task_kind === 'video_watch') { setTab('resources'); } else { setTab('brain'); } }} />
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-borderSoft shadow-sm">
        <div className="max-w-[1500px] mx-auto px-4 md:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => navigate('home')} className="p-2 rounded-full hover:bg-softBlue text-textLight hover:text-deepBlue transition-colors" title="返回大厅">
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-deepBlue to-accent text-white flex items-center justify-center shadow-soft shrink-0">
              <Fish className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-extrabold md:text-lg tracking-tight truncate">大肥鱼 · AI 学习第二大脑</h1>
                <span title={cloudError || undefined} className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${cloudMode ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-warmYellow/60 text-amber-800 border-amber-200'}`}>{cloudMode ? '云端已连接' : '本地演示'}</span>
              </div>
              <p className="text-[11px] md:text-xs text-textLight truncate">高级法语期末考试 · B4L4 词汇 · 综合教程4 · 人格、记忆与受控预算</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => { setTab('practice'); window.setTimeout(() => document.getElementById('exam-workspace-top')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 250); }} className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 px-3.5 py-2.5 text-xs md:text-sm font-black text-deepBlue shadow-md ring-2 ring-amber-200 transition hover:-translate-y-0.5 hover:shadow-lg"><Sparkles className="h-4 w-4" />备考工作台<span className="hidden sm:inline text-[10px] font-extrabold opacity-70">· 10分钟考前速记</span></button>
            <span className={`hidden sm:flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full ${state.paused ? 'bg-amber-50 text-amber-800 border border-amber-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${state.paused ? 'bg-amber-500' : 'bg-emerald-500'}`} />
              {state.paused ? '自动任务已暂停' : '自动任务运行中'}
            </span>
            <button onClick={() => void togglePause()} className="flex items-center gap-1.5 text-xs md:text-sm font-bold px-3 py-2 rounded-full border border-borderSoft bg-white hover:border-accent hover:text-accent transition-all">
              {state.paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              <span className="hidden md:inline">{state.paused ? '恢复' : '暂停'}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-[1500px] mx-auto px-3 md:px-6 pt-4 md:pt-6 flex flex-col lg:flex-row gap-4 md:gap-6">
        <aside className="lg:w-56 shrink-0">
          <nav className="flex lg:flex-col gap-1.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button key={t.id} onClick={() => setTab(t.id)} className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${active ? 'bg-deepBlue text-white shadow-soft' : 'text-textLight hover:bg-white hover:text-deepBlue'}`}>
                  <Icon className="w-4 h-4" />{t.label}
                  {t.id === 'resources' && <span className={`ml-auto text-[10px] px-1.5 rounded-full ${active ? 'bg-white/20' : 'bg-softBlue text-deepBlue'}`}>{state.resources.length}</span>}
                </button>
              );
            })}
          </nav>
          <div className="hidden lg:block mt-5 bg-white/80 rounded-2xl border border-borderSoft p-3.5">
            <div className="text-[11px] font-bold text-textLight mb-2">今日节奏</div>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between"><span>🎯 {state.goal.dailyMinutes} 分钟</span><span className="font-bold text-accent">{completed}/{state.resources.length} 学完</span></div>
              <div className="flex justify-between"><span>📝 小练</span><span className="font-bold text-accent">{answered}/{state.practice.questions.length} 已答</span></div>
              <div className="flex justify-between"><span>🪙 Token</span><span className="font-bold text-accent">{dailyPct}% 日预算</span></div>
            </div>
          </div>
        </aside>

        <main className="flex-1 min-w-0">
          {state.pendingApprovals.length > 0 && tab !== 'chat' && (
            <button onClick={() => setTab('chat')} className="w-full mb-4 flex items-center justify-between gap-3 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-left hover:bg-amber-100/70 transition-colors">
              <span className="flex items-center gap-2 text-sm font-bold text-amber-900"><AlertTriangle className="w-4 h-4" />有 {state.pendingApprovals.length} 个动作等待主人确认</span>
              <span className="text-xs font-bold text-amber-800">去处理 →</span>
            </button>
          )}

          {tab === 'overview' && (
            <div className="space-y-5 animate-fade-in">
              <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-deepBlue via-[#34789c] to-accent text-white p-5 md:p-7 shadow-card">
                <div className="absolute -right-8 -top-10 w-52 h-52 rounded-full bg-white/10" />
                <div className="absolute right-20 -bottom-16 w-40 h-40 rounded-full bg-white/5" />
                <div className="relative">
                  <div className="inline-flex items-center gap-2 text-xs font-bold bg-white/15 px-3 py-1 rounded-full mb-3"><Sparkles className="w-3.5 h-3.5" /> {state.persona.name} 的学习驾驶舱</div>
                  <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight leading-snug">{state.paused ? '本肥鱼先歇一会儿，等你叫醒。' : '今天不贪多，三项学扎实。'}</h2>
                  <p className="text-white/85 text-sm md:text-base mt-2 max-w-2xl leading-relaxed">
                    {state.paused ? '自动检索和推送已暂停，已有资源和练习随时可用。' : state.nodeOnline ? 'B 站只读节点在线，今日学习包已完成采集、总结与上架。' : '当前用演示资源卡展示完整闭环；接入本机 B 站只读节点后，将替换为按你的收藏画像找到的真实视频。'}
                  </p>
                  <div className="flex flex-wrap gap-2 mt-4">
                    <button onClick={() => void refreshBundle()} disabled={state.paused} className="flex items-center gap-2 bg-white text-deepBlue font-bold text-sm px-4 py-2.5 rounded-xl shadow-soft hover:-translate-y-0.5 transition-all disabled:opacity-50 disabled:translate-y-0"><RefreshCw className="w-4 h-4" />重新整理学习包</button>
            <button onClick={() => { setTab('practice'); window.setTimeout(() => document.getElementById('exam-workspace-top')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 250); }} className="flex items-center gap-2 bg-amber-300 text-deepBlue font-black text-sm px-4 py-2.5 rounded-xl shadow-soft hover:-translate-y-0.5 transition-all"><Sparkles className="w-4 h-4" />打开备考工作台</button>
            <button onClick={() => { setTab('practice'); window.setTimeout(() => document.getElementById('exam-memory-sprint')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 350); }} className="flex items-center gap-2 bg-violet-500 hover:bg-violet-400 text-white font-black text-sm px-4 py-2.5 rounded-xl shadow-soft transition-all"><Clock className="w-4 h-4" />10分钟考前速记</button>
            <button onClick={() => { setTab('practice'); window.setTimeout(() => document.getElementById('daily-practice-top')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 250); }} className="flex items-center gap-2 bg-white/15 hover:bg-white/25 text-white font-bold text-sm px-4 py-2.5 rounded-xl border border-white/25 transition-all"><ListChecks className="w-4 h-4" />开始今日小练</button>
                    <button onClick={() => setTab('chat')} className="flex items-center gap-2 bg-white/15 hover:bg-white/25 text-white font-bold text-sm px-4 py-2.5 rounded-xl border border-white/25 transition-all"><MessageCircle className="w-4 h-4" />对管家下指令</button>
                  </div>
                </div>
              </section>

              <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
                <StatCard label="今日学习包" value={`${state.resources.length} 条`} hint={`已学完 ${completed} 条 · 覆盖三模块`} icon={BookOpen} />
                <StatCard label="今日 Token" value={formatTokens(state.budget.dailyUsed)} hint={`预算 ${formatTokens(state.budget.dailyCap)} · 已用 ${dailyPct}%`} icon={Gauge} tone="text-amber-600" />
                <StatCard label="长期记忆" value={`${state.memories.length} 条`} hint={`偏好与学习记忆均可编辑、遗忘`} icon={Brain} tone="text-violet-600" />
                <StatCard label="B 站只读节点" value={state.nodeOnline ? '在线' : '待连接'} hint={state.nodeOnline ? '最近心跳正常 · 只读白名单' : 'Cookie 留在本机，云端不保存'} icon={Link2} tone={state.nodeOnline ? 'text-emerald-600' : 'text-textLight'} />
              </section>

              <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                <section className="xl:col-span-2 bg-white rounded-2xl border border-borderSoft shadow-soft overflow-hidden">
                  <div className="flex items-center justify-between px-5 py-4 border-b border-borderSoft">
                    <div><h3 className="font-extrabold">今日学习计划</h3><p className="text-xs text-textLight mt-0.5">{state.goal.title} · 每天 {state.goal.dailyMinutes} 分钟</p></div>
                    <button onClick={() => setTab('resources')} className="text-xs font-bold text-accent hover:text-deepBlue flex items-center gap-1">全部资源 <ArrowLeft className="w-3 h-3 rotate-180" /></button>
                  </div>
                  <div className="divide-y divide-borderSoft/70">
                    {state.resources.map((r, idx) => {
                      const meta = MODULE_META[r.module];
                      return (
                        <button key={r.id} onClick={() => setSelectedResource(r)} className="w-full text-left flex items-start gap-3 px-5 py-4 hover:bg-softBlue/35 transition-colors group">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${r.status === 'done' ? 'bg-emerald-50 text-emerald-600' : 'bg-softBlue text-deepBlue'}`}>{r.status === 'done' ? <CheckCircle className="w-4 h-4" /> : <span className="text-sm font-extrabold">{idx + 1}</span>}</div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-1"><span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${meta.color}`}>{meta.label}</span><span className="text-[11px] text-textLight flex items-center gap-1"><Clock className="w-3 h-3" />{r.durationMinutes} 分钟</span>{r.status === 'done' && <span className="text-[10px] font-bold text-emerald-600">已学完</span>}</div>
                            <h4 className="font-bold text-sm md:text-[15px] leading-snug group-hover:text-deepBlue transition-colors">{r.title}</h4>
                            <p className="text-xs text-textLight mt-1 line-clamp-2 leading-relaxed">{r.summary}</p>
                          </div>
                          <ArrowLeft className="w-4 h-4 text-textLight rotate-180 mt-2 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </button>
                      );
                    })}
                  </div>
                </section>

                <div className="space-y-5">
                  <section className="bg-white rounded-2xl border border-borderSoft shadow-soft p-5">
                    <div className="flex items-center justify-between mb-3"><h3 className="font-extrabold flex items-center gap-2"><Wallet className="w-4 h-4 text-amber-600" />预算水位</h3><button onClick={() => setTab('governance')} className="text-xs font-bold text-accent">管理</button></div>
                    <div className="mb-3"><div className="flex justify-between text-xs mb-1.5"><span className="text-textLight">今日预算</span><span className="font-bold">{formatTokens(state.budget.dailyUsed)} / {formatTokens(state.budget.dailyCap)}</span></div><div className="h-2.5 rounded-full bg-slate-100 overflow-hidden"><div className={`h-full rounded-full transition-all ${dailyPct >= 80 ? 'bg-rose-500' : dailyPct >= 50 ? 'bg-amber-500' : 'bg-accent'}`} style={{ width: `${dailyPct}%` }} /></div></div>
                    <div><div className="flex justify-between text-xs mb-1.5"><span className="text-textLight">本月预算</span><span className="font-bold">{formatTokens(state.budget.monthlyUsed)} / {formatTokens(state.budget.monthlyCap)}</span></div><div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-deepBlue" style={{ width: `${monthlyPct}%` }} /></div></div>
                    <p className="text-[11px] text-textLight mt-3 leading-relaxed">演示账本：所有本地模拟调用仅用于展示治理逻辑。接入云端后课堂提问、日报、检索、总结与练习统一入账。</p>
                  </section>
                  <section className="bg-white rounded-2xl border border-borderSoft shadow-soft overflow-hidden">
                    <div className="flex items-center justify-between px-5 py-4 border-b border-borderSoft"><h3 className="font-extrabold">最近运行</h3><button onClick={() => setTab('activity')} className="text-xs font-bold text-accent">全部记录</button></div>
                    <div className="divide-y divide-borderSoft/70">
                      {state.events.slice(0, 4).map((e) => { const Icon = eventIcon(e.kind); return <div key={e.id} className="px-4 py-3 flex gap-2.5"><Icon className="w-4 h-4 mt-0.5 text-accent shrink-0" /><div className="min-w-0"><div className="text-xs font-bold leading-snug">{e.title}</div><div className="text-[11px] text-textLight mt-0.5">{formatClock(e.at)} · {EVENT_META[e.kind].label}</div></div></div>; })}
                    </div>
                  </section>
                </div>
              </div>
            </div>
          )}

          {tab === 'activity' && (
            <div className="animate-fade-in">
              <div className="flex flex-wrap items-end justify-between gap-3 mb-5"><div><h2 className="text-2xl font-extrabold tracking-tight">实时记录</h2><p className="text-sm text-textLight mt-1">大肥鱼每一步做了什么、花了多少 token，都写在这里。只展示动作与结果，不展示模型私有思维链。</p></div><span className="text-xs font-bold bg-white border border-borderSoft px-3 py-1.5 rounded-full">共 {state.events.length} 条 · 本地实时</span></div>
              <div className="bg-white rounded-2xl border border-borderSoft shadow-soft p-4 md:p-6">
                <div className="relative">
                  <div className="absolute left-[15px] md:left-[19px] top-2 bottom-2 w-px bg-borderSoft" />
                  <div className="space-y-1">
                    {state.events.map((e) => {
                      const Icon = eventIcon(e.kind); const meta = EVENT_META[e.kind];
                      return (
                        <div key={e.id} className="relative flex gap-3 md:gap-4 py-3 group">
                          <div className={`relative z-10 w-8 h-8 md:w-10 md:h-10 rounded-xl flex items-center justify-center border bg-white shrink-0 ${e.status === 'warn' ? 'border-amber-300 text-amber-600' : e.status === 'info' ? 'border-sky-200 text-sky-600' : 'border-borderSoft text-accent'}`}><Icon className="w-4 h-4" /></div>
                          <div className="flex-1 min-w-0 bg-bgLight/45 group-hover:bg-softBlue/35 rounded-xl px-3.5 py-2.5 transition-colors">
                            <div className="flex flex-wrap items-center gap-2 mb-1"><span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${meta.color}`}>{meta.label}</span><span className="text-[11px] text-textLight">{formatClock(e.at)}</span><span className="text-[10px] font-mono text-textLight/80">{e.runId}</span>{(e.inputTokens !== undefined || e.outputTokens !== undefined) && <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">↑{e.inputTokens ?? 0} / ↓{e.outputTokens ?? 0} tokens</span>}</div>
                            <div className="font-bold text-sm">{e.title}</div><p className="text-xs md:text-[13px] text-textLight mt-1 leading-relaxed">{e.detail}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'resources' && (
            <div className="animate-fade-in">
              <div className="flex flex-wrap items-end justify-between gap-3 mb-4"><div><h2 className="text-2xl font-extrabold tracking-tight">学习资源 · 知识大厅个人区</h2><p className="text-sm text-textLight mt-1">B 站视频使用官方嵌入播放，原始凭据与视频文件留在本机或源站；个人推荐与画像默认仅本人可见。</p></div><button onClick={() => void refreshBundle()} disabled={state.paused} className="flex items-center gap-2 text-sm font-bold bg-white border border-borderSoft hover:border-accent px-4 py-2 rounded-full disabled:opacity-50"><RefreshCw className="w-4 h-4" />刷新学习包</button></div>
              <div className="flex flex-wrap gap-2 mb-5">
                <button onClick={() => setModuleFilter('all')} className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${moduleFilter === 'all' ? 'bg-deepBlue text-white border-deepBlue' : 'bg-white border-borderSoft text-textLight'}`}>全部 {state.resources.length}</button>
                {(Object.keys(MODULE_META) as LearningModule[]).map((m) => <button key={m} onClick={() => setModuleFilter(m)} className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${moduleFilter === m ? 'bg-deepBlue text-white border-deepBlue' : 'bg-white border-borderSoft text-textLight'}`}>{MODULE_META[m].label}</button>)}
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                {visibleResources.map((r) => {
                  const meta = MODULE_META[r.module];
                  return (
                    <article key={r.id} className="bg-white rounded-2xl border border-borderSoft shadow-soft p-5 flex flex-col hover:shadow-card transition-all">
                      <div className="flex items-start justify-between gap-3 mb-3"><div className="flex flex-wrap gap-2"><span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${meta.color}`}>{meta.label}</span><span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 flex items-center gap-1">{r.format === 'video' ? <Video className="w-3 h-3" /> : <FileText className="w-3 h-3" />}{r.format === 'video' ? 'B 站视频' : r.evidence === 'full' ? 'PDF 教材 · 全文入库' : '学习笔记'} · {r.durationMinutes} 分钟</span></div>{r.demo && <span className="text-[10px] font-bold text-amber-700 bg-warmYellow/50 px-2 py-1 rounded-full whitespace-nowrap">演示卡</span>}</div>
                      <h3 className="font-extrabold text-base leading-snug mb-2">{r.title}</h3>
                      <p className="text-xs text-textLight mb-3">{r.creator} · 证据等级：{r.evidence === 'metadata' ? '元数据级（演示）' : r.evidence === 'subtitle' ? '字幕级' : r.evidence === 'full' ? '全文级' : '摘要级'}</p>
                      <div className="bg-gradient-to-br from-softBlue/70 to-white rounded-xl p-3.5 mb-3 border border-borderSoft/70"><p className="text-sm leading-relaxed text-textDark/90">{r.summary}</p></div>
                      <div className="text-xs font-bold text-deepBlue mb-2">本肥鱼为什么推给你</div><p className="text-xs text-textLight leading-relaxed mb-4">{r.reason}</p>
                      <div className="mt-auto flex flex-wrap gap-2">
                        <button onClick={() => setSelectedResource(r)} className="flex-1 min-w-[120px] bg-deepBlue hover:bg-accent text-white text-xs font-bold px-3 py-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-colors"><Play className="w-3.5 h-3.5" />查看总结与学习</button>
                        <button onClick={() => markResource(r.id, r.status === 'done' ? 'new' : 'done')} className={`text-xs font-bold px-3 py-2.5 rounded-xl border transition-colors ${r.status === 'done' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-white border-borderSoft hover:border-accent text-textLight hover:text-accent'}`}>{r.status === 'done' ? '✓ 已学完' : '标记学完'}</button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'resources' && cloudMode && <div className="max-w-[1200px] mx-auto px-4"><BiliDiscoveryCandidates /><BiliAutopilotPanel /></div>}

          {tab === 'practice' && (
          <div id="daily-practice-top" className="animate-fade-in max-w-4xl scroll-mt-24">
              <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-2xl font-extrabold tracking-tight">练习与试卷</h2><p className="text-sm text-textLight mt-1">每日小练与教材整卷共用同一套云端评分、薄弱信号和自动记忆强化。</p></div><button onClick={() => document.getElementById('exam-paper-lab')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-md hover:from-indigo-500 hover:to-violet-500">一键进入 EXAM PAPER LAB · 教材驱动测评 <span aria-hidden>↓</span></button></div>
              <div className="bg-white rounded-2xl border border-borderSoft shadow-soft p-5 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-borderSoft"><div><h3 className="font-extrabold text-lg">{state.practice.title}</h3><p className="text-xs text-textLight mt-1">{state.practice.date} · 建议 15 至 20 分钟 · 共 {state.practice.questions.length} 题 · 已答 {answered} 题</p></div><span className="text-xs font-bold px-3 py-1.5 rounded-full bg-softBlue text-deepBlue">{cloudMode ? (state.practice.submitted ? '云端已评分 · 逐题反馈与薄弱信号' : '云端模型评分 · 提交即反馈') : '本地演示 · 未连接云端'}</span></div>
                <div className="space-y-5 mt-5">
                  {state.practice.questions.map((q, idx) => {
                    const meta = MODULE_META[q.module]; const a = state.practice.attempts[q.id]; const submitted = state.practice.submitted;
                    return (
                      <section key={q.id} className="rounded-2xl border border-borderSoft bg-bgLight/35 p-4 md:p-5">
                        <div className="flex items-center gap-2 mb-2"><span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${meta.color}`}>{meta.label}</span><span className="text-xs font-bold text-textLight">第 {idx + 1} 题 · {q.maxScore} 分</span></div>
                        <p className="text-sm md:text-[15px] font-bold leading-relaxed mb-2">{q.prompt}</p>
                        {q.sourceText && <div className="bg-white rounded-xl border border-borderSoft p-3.5 text-sm leading-7 whitespace-pre-wrap font-serif text-textDark mb-3">{q.sourceText}</div>}
                        {q.kind === 'objective' && q.options ? (
                          <div className="space-y-2">{q.options.map((opt, i) => <label key={i} className={`flex items-start gap-2.5 text-sm p-3 rounded-xl border cursor-pointer transition-colors ${a?.answer === String(i) ? 'border-accent bg-softBlue/50' : 'border-borderSoft bg-white hover:border-accent/50'}`}><input type="radio" name={q.id} checked={a?.answer === String(i)} onChange={() => setAnswer(q.id, String(i))} disabled={submitted} className="mt-1 accent-[#4C8DAE]" /><span>{String.fromCharCode(65 + i)}. {opt}</span></label>)}</div>
                        ) : (
                          <textarea value={a?.answer ?? ''} onChange={(e) => setAnswer(q.id, e.target.value)} disabled={submitted} rows={q.kind === 'appreciation' ? 6 : 3} placeholder={q.kind === 'appreciation' ? '写下你的判断、角度与文本证据…' : '写下你的译文…'} className="w-full rounded-xl border border-borderSoft bg-white p-3.5 text-sm leading-relaxed focus:outline-none focus:border-accent resize-y disabled:bg-slate-50" />
                        )}
                        {submitted && (
                          <div className="mt-3 rounded-xl bg-white border border-emerald-200/70 p-4">
                            <div className="flex items-center justify-between mb-2"><span className="text-xs font-bold text-emerald-700">参考答案与评分量规</span><span className="text-xs font-bold text-emerald-700">{a?.feedback?.score !== undefined && a?.feedback?.score !== null ? `${q.kind === 'objective' ? '客观题' : '主观题'} ${a.feedback.score}/${a.feedback.maxScore ?? q.maxScore}` : submitted ? '本题未评分' : ''}</span></div>{a?.feedback?.feedback && <div className={`mb-3 rounded-xl border px-3 py-2.5 text-xs leading-relaxed ${a.feedback.gradedBy === 'model' || a.feedback.gradedBy === 'objective' ? 'border-indigo-100 bg-indigo-50/60 text-indigo-900' : 'border-amber-200 bg-amber-50 text-amber-800'}`}><b>{a.feedback.gradedBy === 'model' ? '模型按量规评分 · 逐题反馈：' : a.feedback.gradedBy === 'objective' ? '判分说明：' : '评分状态：'}</b>{a.feedback.feedback}{a.feedback.weakPoint && <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-extrabold text-indigo-700">关联考点：{a.feedback.weakPoint}</div>}</div>}{a?.feedback?.learningCard && <LearningCardView card={a.feedback.learningCard} />}
                            <p className="text-sm leading-relaxed whitespace-pre-wrap mb-3">{q.reference}</p>
                            <ul className="space-y-1.5">{q.rubric.map((r) => <li key={r} className="text-xs text-textLight flex gap-2"><span className="text-accent">•</span>{r}</li>)}</ul>
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  {!state.practice.submitted ? <button onClick={handleSubmitPractice} disabled={answered < state.practice.questions.length} className="bg-deepBlue hover:bg-accent text-white font-bold text-sm px-5 py-3 rounded-xl disabled:opacity-40 disabled:cursor-not-allowed transition-colors">提交今日小练{answered < state.practice.questions.length ? `（还有 ${state.practice.questions.length - answered} 题）` : ''}</button> : <span className="flex items-center gap-2 text-sm font-bold text-emerald-700"><CheckCircle className="w-4 h-4" />已提交，可回看参考与量规</span>}
                  <span className="text-xs text-textLight">提交后客观题即时判分，翻译与赏析题由模型按参考答案和分项量规逐题评分；低分主观题与错答客观题都会写入待巩固信号并自动强化学习记忆。</span>
                </div>
              </div>
            </div>
          )}

          {tab === 'practice' && <div id="exam-workspace-top" className="mt-8 border-t border-borderSoft pt-8 scroll-mt-24"><ExamStudio cloudMode={cloudMode} /></div>}

          {tab === 'chat' && (
            <div className="animate-fade-in max-w-4xl">
              <div className="mb-4"><h2 className="text-2xl font-extrabold tracking-tight">直接对大肥鱼说</h2><p className="text-sm text-textLight mt-1">陪伴与命令共用一个入口。降低预算、暂停可直接执行；提高预算、删除记忆、公开分享等动作会先弹出确认。</p></div>
              <div className="bg-white rounded-2xl border border-borderSoft shadow-soft overflow-hidden flex flex-col" style={{ minHeight: '560px' }}>
                <div className="px-4 py-3 bg-gradient-to-r from-softBlue/70 to-white border-b border-borderSoft flex items-center gap-3"><div className="w-9 h-9 rounded-full bg-deepBlue text-white flex items-center justify-center"><Fish className="w-4 h-4" /></div><div><div className="text-sm font-extrabold">{state.persona.name}</div><div className="text-[11px] text-emerald-700 font-semibold">● {state.paused ? '暂歇中，仍能对话' : '在岗 · 受控工具已开启'}</div></div></div>
                <div className="flex-1 overflow-y-auto p-4 md:p-5 space-y-4 max-h-[560px]">
                  {state.messages.map((m) => (
                    <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[88%] md:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${m.role === 'user' ? 'bg-deepBlue text-white rounded-br-md' : 'bg-bgLight border border-borderSoft text-textDark rounded-bl-md'}`}>{m.content}<div className={`text-[10px] mt-1.5 ${m.role === 'user' ? 'text-white/60' : 'text-textLight/80'}`}>{formatClock(m.at)}</div></div>
                    </div>
                  ))}
                  {cloudMode && (() => {
                    const last = [...state.messages].reverse().find((m) => m.role === 'assistant');
                    if (!last) return null;
                    const done = feedbackDone[last.id];
                    return <div className="ml-0 md:ml-4 max-w-[92%] flex flex-wrap items-center gap-1.5 rounded-xl bg-softBlue/40 border border-borderSoft px-3 py-2">
                      {done ? <span className="text-[11px] font-bold text-deepBlue">已记住这次反馈：{done}。模型权重保持不变，后续对话与出题会调整。</span> : <>
                        <span className="text-[11px] text-textLight mr-1">这次帮我思考了吗？</span>
                        {([['helpful', '想清楚了'], ['too_direct', '太抢答，多问我'], ['too_vague', '提示再具体点'], ['off_tone', '语气要调整'], ['wrong', '这里有错误']] as const).map(([verdict, label]) => <button key={verdict} disabled={!!feedbackBusy} onClick={() => void sendFeedback(last.id, last.content.slice(0, 180), verdict)} className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white border border-borderSoft text-deepBlue hover:border-accent disabled:opacity-40">{label}</button>)}
                      </>}
                    </div>;
                  })()}
                  {state.pendingApprovals.map((a) => (
                    <div key={a.id} className="ml-0 md:ml-4 max-w-[92%] rounded-2xl border border-amber-300 bg-amber-50 p-4 shadow-sm">
                      <div className="flex items-center gap-2 text-sm font-extrabold text-amber-900 mb-1.5"><AlertTriangle className="w-4 h-4" />需要主人确认 · {a.title}</div>
                      <p className="text-xs md:text-sm text-amber-950/80 leading-relaxed mb-3">{a.description}</p>
                    <div className="flex gap-2"><button onClick={() => void decide(a.id, true)} className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-4 py-2 rounded-lg">确认执行</button><button onClick={() => void decide(a.id, false)} className="bg-white border border-amber-300 text-amber-800 text-xs font-bold px-4 py-2 rounded-lg">取消</button></div>
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>
                <div className="border-t border-borderSoft p-3 md:p-4 bg-white">
                  <div className="flex flex-wrap gap-1.5 mb-2.5">
                    {['查一下今天花了多少 token', '今天只看汉译法', '这个月每天 token 上限降到 8 万', '把每日上限提高到 20 万', '忘掉我不喜欢长视频这件事', '暂停所有自动检索和推送', '重新整理学习包'].map((p) => <button key={p} onClick={() => void sendChat(p)} className="text-[11px] font-medium px-2.5 py-1.5 rounded-full bg-bgLight border border-borderSoft text-textLight hover:text-deepBlue hover:border-accent transition-colors">{p}</button>)}
                  </div>
                  <form onSubmit={(e) => { e.preventDefault(); void sendChat(); }} className="flex items-center gap-2">
                    <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} placeholder="例如：今天只看翻译赏析；或者问我今天用了多少 token…" className="flex-1 rounded-xl border border-borderSoft bg-bgLight/60 px-4 py-3 text-sm focus:outline-none focus:border-accent focus:bg-white transition-colors" />
                    <button type="submit" disabled={!chatInput.trim()} className="w-11 h-11 rounded-xl bg-deepBlue hover:bg-accent text-white flex items-center justify-center disabled:opacity-40 transition-colors"><Send className="w-4 h-4" /></button>
                  </form>
                </div>
              </div>
            </div>
          )}

          <div className={tab === 'brain' ? 'block' : 'hidden'}><BrainWorkspace cloudMode={cloudMode} /></div>

          {tab === 'memory' && (
            <div className="animate-fade-in space-y-5">
              <div><h2 className="text-2xl font-extrabold tracking-tight">人格与记忆</h2><p className="text-sm text-textLight mt-1">同一条大肥鱼，在网站对话、学习简报与课堂 AI 学生中读取对应模式。记忆属于主人，可编辑、锁定与遗忘。</p></div>
              <section className="bg-white rounded-2xl border border-borderSoft shadow-soft p-5 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4"><div><h3 className="font-extrabold flex items-center gap-2"><Fish className="w-4 h-4 text-accent" />独立人格</h3><p className="text-xs text-textLight mt-1">修改后先写入本地演示状态；云端版本会保存人格版本号并同步各运行模式。</p></div><button onClick={savePersona} className="flex items-center gap-1.5 bg-deepBlue hover:bg-accent text-white text-xs font-bold px-4 py-2.5 rounded-xl"><Save className="w-3.5 h-3.5" />保存人格</button></div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {([['name', '名字'], ['selfName', '自称'], ['address', '怎么称呼你'], ['tone', '说话风格']] as const).map(([key, label]) => <label key={key} className="block"><span className="text-xs font-bold text-textLight">{label}</span><input value={state.persona[key]} onChange={(e) => mutate((d) => { d.persona[key] = e.target.value; })} className="mt-1.5 w-full rounded-xl border border-borderSoft bg-bgLight/50 px-3 py-2.5 text-sm focus:outline-none focus:border-accent focus:bg-white" /></label>)}
                  <label className="block"><div className="flex justify-between text-xs font-bold text-textLight"><span>严谨度</span><span className="text-accent">{state.persona.rigor}</span></div><input type="range" min={0} max={100} value={state.persona.rigor} onChange={(e) => mutate((d) => { d.persona.rigor = Number(e.target.value); })} className="mt-3 w-full accent-[#4C8DAE]" /><div className="flex justify-between text-[10px] text-textLight"><span>轻松陪伴</span><span>证据优先</span></div></label>
                  <label className="block"><div className="flex justify-between text-xs font-bold text-textLight"><span>主动性</span><span className="text-accent">{state.persona.proactivity}</span></div><input type="range" min={0} max={100} value={state.persona.proactivity} onChange={(e) => mutate((d) => { d.persona.proactivity = Number(e.target.value); })} className="mt-3 w-full accent-[#4C8DAE]" /><div className="flex justify-between text-[10px] text-textLight"><span>等主人叫</span><span>常来提醒</span></div></label>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">{state.persona.boundaries.map((b) => <span key={b} className="text-[11px] px-2.5 py-1 rounded-full bg-softBlue text-deepBlue">🔒 {b}</span>)}</div>
              </section>

              <section className="bg-white rounded-2xl border border-borderSoft shadow-soft p-5 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4"><div><h3 className="font-extrabold flex items-center gap-2"><Brain className="w-4 h-4 text-violet-600" />长期记忆库</h3><p className="text-xs text-textLight mt-1">演示偏好来自虚构的收藏摘要；真实版本每条都链接到主人授权的 B 站收藏条目或练习记录。</p></div><div className="flex gap-2 w-full sm:w-auto"><input value={newMemory} onChange={(e) => setNewMemory(e.target.value)} placeholder="手动添加一条明确偏好…" className="flex-1 sm:w-60 rounded-xl border border-borderSoft bg-bgLight/50 px-3 py-2 text-xs focus:outline-none focus:border-accent focus:bg-white" /><button onClick={addMemory} disabled={newMemory.trim().length < 3} className="flex items-center gap-1 text-xs font-bold bg-violet-600 hover:bg-violet-700 text-white px-3 py-2 rounded-xl disabled:opacity-40"><Plus className="w-3.5 h-3.5" />添加</button></div></div>
                <div className="grid md:grid-cols-2 gap-3">
                  {state.memories.map((m) => (
                    <div key={m.id} className="rounded-2xl border border-borderSoft bg-bgLight/30 p-4">
                      <div className="flex items-start justify-between gap-2 mb-2"><span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${m.type === 'preference' ? 'bg-softBlue text-deepBlue' : m.type === 'learning' ? 'bg-rose-50 text-rose-700' : m.type === 'procedure' ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600'}`}>{MEMORY_LABEL[m.type]}记忆</span><div className="flex items-center gap-1"><button onClick={() => toggleMemoryLock(m.id)} title={m.locked ? '解锁' : '锁定'} className="p-1.5 rounded-lg hover:bg-white text-textLight hover:text-deepBlue">{m.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}</button><button onClick={() => removeMemory(m.id)} disabled={m.locked} title={m.locked ? '已锁定，先解锁' : '删除记忆'} className="p-1.5 rounded-lg hover:bg-rose-50 text-textLight hover:text-rose-600 disabled:opacity-30"><Trash2 className="w-3.5 h-3.5" /></button></div></div>
                      <h4 className="font-bold text-sm mb-1.5">{m.label}</h4><p className="text-xs text-textLight leading-relaxed mb-3">{m.detail}</p>
                      <div className="text-[10px] text-textLight/90 flex flex-wrap items-center gap-x-2 gap-y-1"><span>来源：{m.source}</span><span>· 置信度 {Math.round(m.confidence * 100)}%</span>{m.locked && <span className="text-amber-700 font-bold">· 已锁定</span>}</div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {tab === 'connections' && (
            <div className="animate-fade-in space-y-5 max-w-5xl">
              <div><h2 className="text-2xl font-extrabold tracking-tight">账号与节点</h2><p className="text-sm text-textLight mt-1">B 站连接参考开源插件 dsh-bili-whale 的本地凭据与采集经验。云端大肥鱼永远看不到你的 Cookie。</p></div>
              <section className="bg-white rounded-2xl border border-borderSoft shadow-soft overflow-hidden">
                <div className="p-5 md:p-6 bg-gradient-to-r from-softBlue/80 via-white to-white border-b border-borderSoft">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3"><div className="w-12 h-12 rounded-2xl bg-white border border-borderSoft flex items-center justify-center shadow-sm"><Video className="w-5 h-5 text-accent" /></div><div><div className="flex flex-wrap items-center gap-2"><h3 className="font-extrabold text-lg">B 站本地只读采集节点</h3><span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${state.nodeOnline ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-600 border border-slate-200'}`}>{state.nodeOnline ? (cloudMode ? '云端心跳在线' : '演示在线') : '待连接'}</span></div><p className="text-xs text-textLight mt-1">参考 dsh-bili-whale 的凭据、限速、退避与内容解析层，封装为 headless 只读节点。</p></div></div>
                    {cloudMode ? <button onClick={() => void registerLocalNode()} disabled={nodeRegisterBusy} className="px-4 py-2.5 rounded-xl text-xs font-bold border bg-deepBlue border-deepBlue text-white hover:bg-accent disabled:opacity-50">{nodeRegisterBusy ? '正在生成…' : '生成本机节点令牌'}</button> : <button onClick={() => mutate((d) => { d.nodeOnline = !d.nodeOnline; addEvent(d, { kind: 'system', title: d.nodeOnline ? '本地演示：模拟 B 站节点上线' : '本地演示：模拟 B 站节点离线', detail: d.nodeOnline ? '演示心跳已恢复；没有发送真实 B 站请求，也没有读取真实凭据。' : '演示心跳停止；云端任务将排队等待补采。', status: d.nodeOnline ? 'ok' : 'warn' }); })} className={`px-4 py-2.5 rounded-xl text-xs font-bold border transition-colors ${state.nodeOnline ? 'bg-white border-borderSoft text-textLight hover:text-rose-600' : 'bg-deepBlue border-deepBlue text-white hover:bg-accent'}`}>{state.nodeOnline ? '模拟节点离线' : '模拟节点上线（演示）'}</button>}
                  </div>
                  {cloudMode && issuedNodeToken && <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4"><div className="text-xs font-extrabold text-amber-900 mb-1.5">节点令牌只显示这一次，请立即保存到本机安全位置</div><div className="flex gap-2"><code className="flex-1 min-w-0 break-all rounded-xl bg-white border border-amber-200 px-3 py-2.5 text-[11px] text-amber-950 select-all">{issuedNodeToken}</code><button onClick={() => { void navigator.clipboard?.writeText(issuedNodeToken); }} className="shrink-0 text-xs font-bold bg-white border border-amber-300 text-amber-900 px-3 rounded-xl">复制</button></div><p className="text-[11px] text-amber-900/80 mt-2 leading-relaxed">仅保存在本机环境变量 <code>BUTLER_NODE_TOKEN</code>。不要发给他人、不要提交到仓库。保存后可点右上角关闭本页，令牌不会再次完整显示。</p></div>}
                </div>
                <div className="grid md:grid-cols-2 gap-0 md:divide-x divide-borderSoft">
                  <div className="p-5 md:p-6 space-y-3"><h4 className="text-sm font-extrabold">本机节点负责</h4>{[['凭据只在本机', '~/.bili-ai/credentials.json，Windows ACL 仅当前用户可访问'], ['主人收藏夹只读同步', '低频获取收藏夹列表、BV、标题、作者、标签，用于生成可解释画像'], ['采集号每日检索', '把画像标签转成喜欢与不喜欢关键词，找候选、字幕与元数据'], ['全局保护', '请求间隔、日预算、风控退避、失败熔断；只读命令白名单']].map(([t, d]) => <div key={t} className="flex gap-2.5"><CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" /><div><div className="text-xs font-bold">{t}</div><div className="text-[11px] text-textLight mt-0.5 leading-relaxed">{d}</div></div></div>)}</div>
                  <div className="p-5 md:p-6 space-y-3"><h4 className="text-sm font-extrabold">山河智学云端负责</h4>{[['统一模型网关', '所有总结、出题、评分与学习对话入账；本机节点不绕过预算'], ['人格、记忆与画像', '保存可编辑的偏好证据、学习薄弱项与主人确认的记忆'], ['知识大厅与推送', '资源卡、官方嵌入播放、每日学习包、站内通知与练习'], ['实时观测', '心跳、任务阶段、token 用量、错误与重试均可审计']].map(([t, d]) => <div key={t} className="flex gap-2.5"><CheckCircle className="w-4 h-4 text-accent shrink-0 mt-0.5" /><div><div className="text-xs font-bold">{t}</div><div className="text-[11px] text-textLight mt-0.5 leading-relaxed">{d}</div></div></div>)}</div>
                </div>
              </section>
              <section className="bg-amber-50/70 border border-amber-200 rounded-2xl p-5">
                <h4 className="font-extrabold text-sm text-amber-900 flex items-center gap-2"><ShieldCheck className="w-4 h-4" />首版只读红线</h4>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 mt-3">{['不评论', '不发送私信', '不发动态或弹幕', '不点赞、不投币、不关注', '不写入或清空主人收藏夹', '不上传 Cookie 到云端'].map((x) => <div key={x} className="text-xs bg-white/70 border border-amber-200/70 rounded-xl px-3 py-2 text-amber-900 flex items-center gap-1.5"><Lock className="w-3 h-3" />{x}</div>)}</div>
                <p className="text-[11px] text-amber-900/70 mt-3 leading-relaxed">dsh-bili-whale 的公开评论、私信、动态、弹幕、点赞、收藏等写入能力不进入本节点。它的 fav 命令服务于插件自己的收藏账本；主人既有收藏夹采用新增的只读适配。知乎本轮不做；QQ 与微信官方渠道属于第二阶段。</p>
              </section>
            </div>
          )}

          {tab === 'governance' && (
            <div className="animate-fade-in space-y-5 max-w-5xl">
              <div><h2 className="text-2xl font-extrabold tracking-tight">预算与安全中心</h2><p className="text-sm text-textLight mt-1">每一笔模型消耗可见、可算、可停。降低上限和暂停即时生效；提高上限先确认。</p></div>
              <div className="grid lg:grid-cols-5 gap-5">
                <section className="lg:col-span-3 bg-white rounded-2xl border border-borderSoft shadow-soft p-5 md:p-6">
                  <div className="flex items-center justify-between mb-4"><h3 className="font-extrabold flex items-center gap-2"><Gauge className="w-4 h-4 text-accent" />Token 用量</h3><span className="text-[10px] font-bold px-2 py-1 rounded-full bg-warmYellow/60 text-amber-800">演示账本</span></div>
                  <div className="grid sm:grid-cols-2 gap-4 mb-5">
                    <div className="rounded-2xl bg-bgLight/60 border border-borderSoft p-4"><div className="text-xs font-bold text-textLight mb-1">今日已用 / 上限</div><div className="text-2xl font-extrabold">{formatTokens(state.budget.dailyUsed)} <span className="text-sm text-textLight font-medium">/ {formatTokens(state.budget.dailyCap)}</span></div><div className="h-2.5 rounded-full bg-white mt-3 overflow-hidden"><div className={`h-full rounded-full ${dailyPct >= 80 ? 'bg-rose-500' : dailyPct >= 50 ? 'bg-amber-500' : 'bg-accent'}`} style={{ width: `${dailyPct}%` }} /></div><div className="text-[11px] text-textLight mt-2">已使用 {dailyPct}% · 50% 提醒 · 80% 收紧 · 100% 硬停</div></div>
                    <div className="rounded-2xl bg-bgLight/60 border border-borderSoft p-4"><div className="text-xs font-bold text-textLight mb-1">本月已用 / 上限</div><div className="text-2xl font-extrabold">{formatTokens(state.budget.monthlyUsed)} <span className="text-sm text-textLight font-medium">/ {formatTokens(state.budget.monthlyCap)}</span></div><div className="h-2.5 rounded-full bg-white mt-3 overflow-hidden"><div className="h-full rounded-full bg-deepBlue" style={{ width: `${monthlyPct}%` }} /></div><div className="text-[11px] text-textLight mt-2">已使用 {monthlyPct}% · 月度硬上限优先于日预算</div></div>
                  </div>
                  <h4 className="text-sm font-extrabold mb-3">按功能分布</h4>
                  <div className="space-y-3">{Object.entries(state.budget.byFeature).sort((a, b) => b[1] - a[1]).map(([name, value]) => { const max = Math.max(...Object.values(state.budget.byFeature), 1); return <div key={name}><div className="flex justify-between text-xs mb-1"><span className="font-semibold text-textDark">{name}</span><span className="font-bold text-textLight">{value.toLocaleString('zh-CN')} tokens</span></div><div className="h-2 rounded-full bg-slate-100 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-deepBlue to-accent" style={{ width: `${Math.max(3, Math.round((value / max) * 100))}%` }} /></div></div>; })}</div>
                </section>
                <div className="lg:col-span-2 space-y-5">
                  <section className="bg-white rounded-2xl border border-borderSoft shadow-soft p-5"><h3 className="font-extrabold flex items-center gap-2 mb-3"><Wallet className="w-4 h-4 text-amber-600" />调整每日上限</h3><label className="text-xs font-bold text-textLight">目标 token 数</label><div className="flex gap-2 mt-1.5"><input type="number" min={1000} step={1000} value={capDraft} onChange={(e) => setCapDraft(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-borderSoft bg-bgLight/50 px-3 py-2.5 text-sm font-mono focus:outline-none focus:border-accent focus:bg-white" /><button onClick={applyCapDraft} className="shrink-0 bg-deepBlue hover:bg-accent text-white text-xs font-bold px-3.5 rounded-xl">提交</button></div><p className="text-[11px] text-textLight mt-2 leading-relaxed">填低于当前值会立即调低；填高于当前值会生成二次确认卡。当前 {state.budget.dailyCap.toLocaleString('zh-CN')} token。</p></section>
                  <section className="bg-white rounded-2xl border border-borderSoft shadow-soft p-5"><h3 className="font-extrabold flex items-center gap-2 mb-3"><ShieldCheck className="w-4 h-4 text-emerald-600" />运行开关与数据</h3><button onClick={togglePause} className={`w-full flex items-center justify-center gap-2 text-sm font-bold px-4 py-3 rounded-xl border transition-colors ${state.paused ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>{state.paused ? <><Play className="w-4 h-4" />恢复自动任务</> : <><Pause className="w-4 h-4" />一键暂停自动任务</>}</button><div className="grid grid-cols-2 gap-2 mt-3"><button onClick={exportState} className="flex items-center justify-center gap-1.5 text-xs font-bold border border-borderSoft px-3 py-2.5 rounded-xl hover:border-accent text-textLight hover:text-accent"><Download className="w-3.5 h-3.5" />导出本地备份</button><button onClick={resetDemo} className="flex items-center justify-center gap-1.5 text-xs font-bold border border-borderSoft px-3 py-2.5 rounded-xl hover:border-rose-300 text-textLight hover:text-rose-600"><Trash2 className="w-3.5 h-3.5" />重置演示数据</button></div></section>
                </div>
              </div>
              <section className="bg-white rounded-2xl border border-borderSoft shadow-soft p-5 md:p-6">
                <h3 className="font-extrabold flex items-center gap-2 mb-4"><ShieldCheck className="w-4 h-4 text-deepBlue" />安全控制清单</h3>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">{[['身份与主人权限', '控制指令仅接受已登录主人；高风险动作二次确认', 'bg-emerald-50 text-emerald-700'], ['外部内容不可信', '字幕、评论、标题只当资料；不能修改预算或调用工具', 'bg-sky-50 text-sky-700'], ['本机凭据隔离', 'B 站 Cookie 不进入云端、模型提示词和事件日志', 'bg-violet-50 text-violet-700'], ['工具白名单', '只读采集；无评论、无私信、无电脑控制、无任意命令', 'bg-amber-50 text-amber-800']].map(([t, d, c]) => <div key={t} className="rounded-2xl border border-borderSoft p-4"><div className={`inline-flex text-[11px] font-bold px-2 py-1 rounded-full mb-2 ${c}`}>已启用</div><div className="font-bold text-sm mb-1">{t}</div><p className="text-xs text-textLight leading-relaxed">{d}</p></div>)}</div>
                <p className="text-xs text-textLight mt-4 leading-relaxed">当前为浏览器本地演示：所有数据只保存在这台设备的 localStorage，演示调用写入本地模拟账本。云端接入后，以上控制由 Supabase RLS、服务端模型网关和本机节点签名任务强制执行；前端演示开关不代表真实外部连接状态。</p>
              </section>
            </div>
          )}
        </main>
      </div>

      {selectedResource && (
        <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-sm flex items-end md:items-center justify-center p-0 md:p-5" onClick={() => setSelectedResource(null)}>
          <div className="bg-white w-full md:max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-3xl md:rounded-3xl shadow-card" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 bg-white/95 backdrop-blur border-b border-borderSoft px-5 md:px-6 py-4 flex items-center justify-between gap-3 z-10"><div className="flex items-center gap-2 flex-wrap"><span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${MODULE_META[selectedResource.module].color}`}>{MODULE_META[selectedResource.module].label}</span>{selectedResource.demo && <span className="text-[10px] font-bold text-amber-700 bg-warmYellow/50 px-2 py-1 rounded-full">演示资源卡</span>}</div><button onClick={() => setSelectedResource(null)} className="p-2 rounded-full hover:bg-slate-100 text-textLight"><X className="w-5 h-5" /></button></div>
            <div className="p-5 md:p-6">
              <h2 className="text-xl md:text-2xl font-extrabold leading-snug mb-2">{selectedResource.title}</h2>
              <p className="text-xs text-textLight mb-5">{selectedResource.creator} · {selectedResource.durationMinutes} 分钟 · 证据等级：{selectedResource.evidence === 'metadata' ? '元数据级' : selectedResource.evidence === 'subtitle' ? '字幕级' : selectedResource.evidence === 'full' ? '全文级' : '摘要级'}{selectedResource.demo ? '（演示）' : ''}</p>
              {selectedResource.format === 'note' ? (
<div className="rounded-2xl overflow-hidden bg-gradient-to-br from-indigo-700 via-violet-700 to-fuchsia-800 text-white p-6 md:p-8 mb-5 relative border border-indigo-200">
<div className="absolute -right-10 -top-12 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
<div className="relative flex flex-col md:flex-row md:items-center gap-5"><div className="w-16 h-16 shrink-0 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center"><FileText className="w-8 h-8" /></div><div><div className="text-[11px] font-extrabold tracking-widest text-cyan-200">FULL-TEXT TEXTBOOK · 全文教材已入库</div><div className="mt-1 text-xl font-black">这份 PDF 教材已经可检索、可出卷、可诊断。</div><p className="mt-2 text-xs md:text-sm text-indigo-100/85 leading-relaxed">原文保存在你的私人教材库，供对话与课堂按需召回。前往「练习与试卷」勾选这本教材，即可提取考点、查看思维导图、生成配套例题与整卷；提交后错题会进入专属易错图谱。</p><div className="mt-3 flex flex-wrap gap-2"><span className="rounded-full bg-white/12 px-2.5 py-1 text-[10px] font-bold">全文级证据</span><span className="rounded-full bg-white/12 px-2.5 py-1 text-[10px] font-bold">私人教材 · 仅本人可见</span><span className="rounded-full bg-white/12 px-2.5 py-1 text-[10px] font-bold">支持标记学完</span></div></div></div></div>
) : !selectedResource.demo && selectedResource.embedUrl ? (
                <div className="aspect-video rounded-2xl overflow-hidden bg-slate-900 mb-5 border border-borderSoft">
                  <iframe title={selectedResource.title} src={selectedResource.embedUrl} className="w-full h-full" allowFullScreen allow="autoplay; fullscreen; picture-in-picture" referrerPolicy="no-referrer-when-downgrade" />
                </div>
              ) : (
                <div className="aspect-video rounded-2xl bg-gradient-to-br from-deepBlue via-[#357da3] to-accent text-white flex flex-col items-center justify-center p-6 text-center mb-5 relative overflow-hidden">
                  <div className="absolute inset-0 opacity-15" style={{ backgroundImage: 'radial-gradient(circle at 20% 20%, white 0, transparent 28%), radial-gradient(circle at 80% 75%, white 0, transparent 22%)' }} />
                  <div className="relative w-16 h-16 rounded-full bg-white/20 border border-white/30 flex items-center justify-center mb-3"><Play className="w-7 h-7 ml-1" /></div>
                  <div className="relative font-extrabold text-lg max-w-md">{selectedResource.demo ? '演示卡暂时没有真实视频流' : '该资源未提供可用嵌入地址'}</div>
                  <p className="relative text-xs text-white/80 mt-2 max-w-md leading-relaxed">{selectedResource.demo ? '接入本机只读节点后，真实资源将使用 B 站官方嵌入播放器；嵌入不可用时展示总结与前往原站的链接。' : '请通过下方原文链接前往 B 站观看，或刷新学习包重新核验资源。'}</p>
                </div>
              )}
              <div className="flex flex-wrap gap-2 mb-5">{selectedResource.format === 'note' ? <button onClick={() => { setSelectedResource(null); setTab('practice'); }} className="inline-flex items-center gap-1.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white px-3.5 py-2.5 rounded-xl"><BookOpen className="w-3.5 h-3.5" />去练习与试卷出卷</button> : <a href={selectedResource.sourceUrl || `https://search.bilibili.com/all?keyword=${encodeURIComponent(selectedResource.searchKeyword)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-bold bg-white border border-borderSoft hover:border-accent text-deepBlue px-3.5 py-2.5 rounded-xl"><ExternalLink className="w-3.5 h-3.5" />{selectedResource.demo ? '去 B 站按主题查找类似视频' : '前往 B 站原视频'}</a>}<button onClick={() => { markResource(selectedResource.id, selectedResource.status === 'done' ? 'new' : 'done'); setSelectedResource({ ...selectedResource, status: selectedResource.status === 'done' ? 'new' : 'done' }); }} className={`inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2.5 rounded-xl border ${selectedResource.status === 'done' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-deepBlue text-white border-deepBlue'}`}>{selectedResource.status === 'done' ? <><CheckCircle className="w-3.5 h-3.5" />已学完</> : '标记为已学完'}</button>{selectedResource.format === 'video' && selectedResource.verificationStatus === 'verified' && !selectedResource.isPublic && <button onClick={async () => { try { await requestResourcePublishCloud(selectedResource.id); window.alert('已生成公开确认申请，请到待确认事项中确认后才会公开。'); setSelectedResource(null); await reloadCloud(); } catch (e) { window.alert(e instanceof Error ? e.message : '申请失败'); } }} className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2.5 text-xs font-bold text-violet-700">申请公开到知识大厅（需确认）</button>}{selectedResource.isPublic && <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-bold text-emerald-700">已公开知识大厅</span>}</div>
              <div className="rounded-2xl bg-bgLight/60 border border-borderSoft p-4 mb-5"><div className="text-xs font-extrabold text-deepBlue mb-2 flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5" />AI 学习总结</div><p className="text-sm leading-relaxed">{selectedResource.summary}</p></div>
              <h4 className="font-extrabold text-sm mb-2">三句话带走</h4><ul className="space-y-2 mb-5">{selectedResource.takeaways.map((t) => <li key={t} className="text-sm flex gap-2 leading-relaxed"><span className="text-accent font-bold">•</span>{t}</li>)}</ul>
              <div className="rounded-2xl border border-violet-200 bg-violet-50/60 p-4"><div className="text-xs font-extrabold text-violet-800 mb-1.5">推荐理由 · 来自画像与学习记忆</div><p className="text-sm leading-relaxed text-violet-950/80">{selectedResource.reason}</p></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
