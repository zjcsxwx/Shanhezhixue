import type {
  ButlerEvent, ButlerEventKind, ButlerMemory, ButlerMessage, ButlerResource, ButlerState, LearningModule, MemoryType, PendingApproval, PracticeQuestion,
} from './butlerTypes';

const KINDS: ButlerEventKind[] = ['system','plan','collect','filter','summary','publish','push','practice','chat','security','memory','billing'];
const MODULES: LearningModule[] = ['fr_zh','zh_fr','appreciation','foundation'];
const MEMORY_TYPES: MemoryType[] = ['preference','learning','event','procedure'];
const APPROVAL_KINDS: PendingApproval['kind'][] = ['raise_budget','change_goal','delete_memory','publish','memory_add'];

function str(v: unknown, fallback = ''): string { return typeof v === 'string' ? v : fallback; }
function num(v: unknown, fallback = 0): number { const n = Number(v); return Number.isFinite(n) ? n : fallback; }

/** 将 butler-core bootstrap 的数据库行映射为驾驶舱领域状态。缺失的可选数据用本地默认补足，绝不伪造云端资源。 */
export function mapCloudSnapshot(raw: any, fallback: ButlerState): ButlerState {
  const settings = raw?.settings ?? {};
  const budget = raw?.budget ?? {};
  const rawResources = Array.isArray(raw?.resources) ? raw.resources : [];
  const rawEvents = Array.isArray(raw?.events) ? raw.events : [];
  const rawMemories = Array.isArray(raw?.memories) ? raw.memories : [];
  const rawMessages = Array.isArray(raw?.messages) ? raw.messages : [];
  const rawApprovals = Array.isArray(raw?.approvals) ? raw.approvals : [];
  const resources: ButlerResource[] = rawResources.filter((r: any) => r.format === 'note' || r.verification_status === 'verified').map((r: any) => ({
    id: String(r.id), title: str(r.title, '未命名资源'), creator: str(r.creator), module: MODULES.includes(r.module) ? r.module : 'foundation',
    format: r.format === 'note' ? 'note' : 'video', durationMinutes: num(r.duration_minutes), summary: str(r.summary),
    takeaways: Array.isArray(r.takeaways) ? r.takeaways.map(String) : [], evidence: ['full','subtitle','snippet','metadata'].includes(r.evidence) ? r.evidence : 'metadata',
    reason: str(r.reason), status: ['new','saved','done'].includes(r.status) ? r.status : 'new', searchKeyword: str(r.search_keyword, '法语笔译'),
    demo: Boolean(r.demo), addedAt: str(r.added_at, new Date().toISOString()), estimatedTokens: 0,
    bvid: r.bvid ? String(r.bvid) : undefined, sourceUrl: r.source_url ? String(r.source_url) : undefined, embedUrl: r.embed_url ? String(r.embed_url) : undefined,
    verificationStatus: r.verification_status ? String(r.verification_status) : undefined, transcriptChars: num(r.transcript_chars ?? 0), transcriptCoverage: num(r.transcript_coverage ?? 0), isPublic: Boolean(r.is_public),
  }));
  const events: ButlerEvent[] = rawEvents.map((e: any) => ({
    id: String(e.id), at: str(e.created_at, new Date().toISOString()), kind: KINDS.includes(e.kind) ? e.kind : 'system',
    title: str(e.title), detail: str(e.detail), status: e.status === 'error' ? 'warn' : ['ok','running','warn','info'].includes(e.status) ? e.status : 'info',
    runId: str(e.run_id, 'run-manual'), inputTokens: num(e.input_tokens), outputTokens: num(e.output_tokens), resourceId: e.resource_id ? String(e.resource_id) : undefined,
  }));
  const memories: ButlerMemory[] = rawMemories.map((m: any) => ({
    id: String(m.id), type: MEMORY_TYPES.includes(m.type) ? m.type : m.type === 'working' ? 'event' : 'preference',
    label: str(m.label, '记忆'), detail: str(m.detail), source: str(m.source), confidence: num(m.confidence, 0.8), locked: Boolean(m.locked), createdAt: str(m.created_at, new Date().toISOString()),
  }));
  const messages: ButlerMessage[] = rawMessages.map((m: any) => ({
    id: String(m.id), role: m.role === 'user' ? 'user' : 'assistant', content: str(m.content), at: str(m.created_at, new Date().toISOString()),
  }));
  if (!messages.length) messages.push(fallback.messages[0]);
  const approvals: PendingApproval[] = rawApprovals.map((a: any) => ({
    id: String(a.id), kind: APPROVAL_KINDS.includes(a.kind) ? a.kind : 'publish', title: str(a.title), description: str(a.description), payload: a.payload ?? {},
  }));
  const rawAttempts: any[] = Array.isArray(raw?.practice?.attempts) ? raw.practice.attempts : [];
  const attempts: Record<string, { answer: string; submittedAt: string; localScore?: number; feedback?: { score?: number | null; maxScore?: number; verdict?: string; gradedBy?: string; feedback?: string; weakPoint?: string; weakPointId?: string; weakPointSpecific?: boolean }; referenceSeen: boolean }> = {};
  for (const a of rawAttempts) {
    attempts[String(a.question_id)] = {
      answer: str(a.answer), submittedAt: str(a.submitted_at), localScore: a.local_score === null || a.local_score === undefined ? undefined : num(a.local_score), feedback: a.feedback && typeof a.feedback === 'object' ? a.feedback : undefined, referenceSeen: Boolean(a.reference_seen),
    };
  }
  const practice = raw?.practice === null ? { ...fallback.practice, title: '今日小练尚未生成', questions: [], attempts: {}, submitted: false } : raw?.practice && Array.isArray(raw.practice.questions) && raw.practice.questions.length
    ? { date: str(raw.practice.practice_date, fallback.practice.date), title: str(raw.practice.title, '今日法语笔译小练'), questions: raw.practice.questions as PracticeQuestion[], attempts, submitted: Boolean(raw.practice.submitted) }
    : fallback.practice;
  const nodes = Array.isArray(raw?.nodes) ? raw.nodes : [];
  const nodeOnline = nodes.some((n: any) => n.status === 'online' && n.last_seen_at && Date.now() - new Date(n.last_seen_at).getTime() < 120_000);
  return {
    version: 1,
    persona: { ...fallback.persona, ...(settings.persona ?? {}) },
    goal: { ...fallback.goal, ...(settings.goal ?? {}) },
    onlyModule: MODULES.includes(settings.only_module) ? settings.only_module : null,
    paused: Boolean(settings.paused), nodeOnline, demoMode: false,
    resources, events, memories, messages,
    budget: {
      dailyCap: num(budget.dailyCap, fallback.budget.dailyCap), monthlyCap: num(budget.monthlyCap, fallback.budget.monthlyCap),
      dailyUsed: num(budget.dailyUsed), monthlyUsed: num(budget.monthlyUsed),
      byFeature: budget.byFeature && typeof budget.byFeature === 'object' ? budget.byFeature : {},
    },
    practice,
    pendingApprovals: approvals,
    lastGeneratedDate: resources.length ? resources[0].addedAt.slice(0, 10) : null,
  };
}
