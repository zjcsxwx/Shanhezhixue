export type LearningModule = 'fr_zh' | 'zh_fr' | 'appreciation' | 'foundation';

export type ButlerTab =
  | 'overview'
  | 'activity'
  | 'resources'
  | 'practice'
  | 'chat'
  | 'brain'
  | 'memory'
  | 'connections'
  | 'governance';

export interface ButlerPersona {
  schemaVersion?: string;
  name: string;
  selfName: string;
  address: string;
  tone: string;
  rigor: number;
  proactivity: number;
  values?: string[];
  thinkingStyle?: string[];
  learningStance?: string;
  boundaries: string[];
}

export interface ButlerGoal {
  title: string;
  examDate: string;
  dailyMinutes: number;
  currentLevel: string;
}

export interface LearningCard { knowledge_point: string; plain_explanation: string; table?: { columns: string[]; rows: string[][] }; memory_tip?: string; diagram_steps?: string[]; mini_example?: string }
export interface ButlerResource {
  id: string;
  title: string;
  creator: string;
  module: LearningModule;
  format: 'video' | 'note';
  durationMinutes: number;
  summary: string;
  takeaways: string[];
  evidence: 'full' | 'subtitle' | 'snippet' | 'metadata';
  reason: string;
  status: 'new' | 'saved' | 'done';
  searchKeyword: string;
  demo: boolean;
  addedAt: string;
  estimatedTokens: number;
  bvid?: string;
  sourceUrl?: string;
embedUrl?: string;
verificationStatus?: string;
transcriptChars?: number;
transcriptCoverage?: number;
isPublic?: boolean;
}

export type ButlerEventKind =
  | 'system'
  | 'plan'
  | 'collect'
  | 'filter'
  | 'summary'
  | 'publish'
  | 'push'
  | 'practice'
  | 'chat'
  | 'security'
  | 'memory'
  | 'billing';

export interface ButlerEvent {
  id: string;
  at: string;
  kind: ButlerEventKind;
  title: string;
  detail: string;
  status: 'ok' | 'running' | 'warn' | 'info';
  runId: string;
  inputTokens?: number;
  outputTokens?: number;
  resourceId?: string;
}

export type MemoryType = 'preference' | 'learning' | 'event' | 'procedure';

export interface ButlerMemory {
  id: string;
  type: MemoryType;
  label: string;
  detail: string;
  source: string;
  confidence: number;
  locked: boolean;
  createdAt: string;
}

export interface TokenBudget {
  dailyCap: number;
  monthlyCap: number;
  dailyUsed: number;
  monthlyUsed: number;
  byFeature: Record<string, number>;
}

export interface ButlerMessage {
  id: string;
  role: 'assistant' | 'user';
  content: string;
  at: string;
  pending?: boolean;
}

export interface PracticeQuestion {
  id: string;
  module: LearningModule;
  kind: 'translate' | 'appreciation' | 'objective';
  prompt: string;
  sourceText?: string;
  options?: string[];
  correctOption?: number;
  reference: string;
  rubric: string[];
  maxScore: number;
}

export interface PracticeAttempt {
answer: string;
submittedAt: string;
localScore?: number;
  feedback?: { score?: number | null; maxScore?: number; verdict?: string; gradedBy?: string; feedback?: string; weakPoint?: string; weakPointId?: string; weakPointSpecific?: boolean; learningCard?: LearningCard };
referenceSeen: boolean;
}

export interface PracticeState {
  date: string;
  title: string;
  questions: PracticeQuestion[];
  attempts: Record<string, PracticeAttempt>;
  submitted: boolean;
}

export interface PendingApproval {
  id: string;
  kind: 'raise_budget' | 'change_goal' | 'delete_memory' | 'publish' | 'memory_add';
  title: string;
  description: string;
  payload: Record<string, string | number>;
}

export interface ButlerState {
  version: number;
  persona: ButlerPersona;
  goal: ButlerGoal;
  onlyModule: LearningModule | null;
  paused: boolean;
  nodeOnline: boolean;
  demoMode: boolean;
  resources: ButlerResource[];
  events: ButlerEvent[];
  memories: ButlerMemory[];
  budget: TokenBudget;
  messages: ButlerMessage[];
  practice: PracticeState;
  pendingApprovals: PendingApproval[];
  lastGeneratedDate: string | null;
}

export interface ButlerCommandResult {
  reply: string;
  approval?: PendingApproval;
  changed?: boolean;
}

export const MODULE_META: Record<LearningModule, { label: string; short: string; color: string }> = {
  fr_zh: { label: '法译汉', short: '法 → 汉', color: 'bg-softBlue text-deepBlue' },
  zh_fr: { label: '汉译法', short: '汉 → 法', color: 'bg-rose-50 text-accent' },
  appreciation: { label: '翻译赏析', short: '译本比较', color: 'bg-warmYellow/60 text-amber-800' },
  foundation: { label: '基础巩固', short: '术语 · 搭配', color: 'bg-emerald-50 text-emerald-700' },
};

export const EVENT_META: Record<ButlerEventKind, { label: string; color: string }> = {
  system: { label: '系统', color: 'bg-slate-100 text-slate-600' },
  plan: { label: '计划', color: 'bg-softBlue text-deepBlue' },
  collect: { label: '采集', color: 'bg-rose-50 text-accent' },
  filter: { label: '筛选', color: 'bg-slate-100 text-slate-600' },
  summary: { label: '总结', color: 'bg-purple-50 text-purple-700' },
  publish: { label: '上架', color: 'bg-emerald-50 text-emerald-700' },
  push: { label: '推送', color: 'bg-warmYellow/60 text-amber-800' },
  practice: { label: '练习', color: 'bg-cyan-50 text-cyan-700' },
  chat: { label: '指令', color: 'bg-indigo-50 text-indigo-700' },
  security: { label: '安全', color: 'bg-rose-50 text-rose-700' },
  memory: { label: '记忆', color: 'bg-violet-50 text-violet-700' },
  billing: { label: '预算', color: 'bg-amber-50 text-amber-800' },
};
