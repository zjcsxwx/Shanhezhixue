import { invoke } from './butlerCloud';

export interface BrainMemory { id: string; type: string; label: string; detail: string; source: string; confidence: number; locked: boolean; tier: 'short'|'long'|'foundation'; strength: number; reinforcement_count: number; created_at: string; updated_at?: string }
export interface CorpusDoc { id: string; title: string; kind: string; layer?: 'self' | 'knowledge'; tags: string[]; content: string; source_name: string; metadata?: Record<string, unknown>; status: string; updated_at: string; created_at: string }
export interface PlanItem { id?: string; plan_id?: string; title: string; detail: string; status: 'pending'|'in_progress'|'done'|'blocked'; position: number; result?: string; result_meta?: Record<string, unknown> }
export interface Plan { id: string; plan_type: 'owner'|'autonomous'; title: string; goal: string; status: string; version: number; auto_cycles: number; max_auto_cycles: number; created_at: string; updated_at: string; items?: PlanItem[] }
export interface PlanRevision { id: string; plan_id: string; version: number; reason: string; created_at: string; snapshot?: unknown }
export interface PlanRun { id: string; plan_id: string; run_no: number; actor: string; action: string; summary: string; status: string; created_at: string }
export interface PlanChoice { id: string; plan_id: string; item_id?: string; prompt: string; options: { label: string; detail: string }[]; reason: string; status: string; selected_index?: number; created_at: string; resolved_at?: string }
export interface BrainSnapshot { persona: { name: string; values?: string[]; thinkingStyle?: string[]; tone?: string }; goal: { title?: string; dailyMinutes?: number }; memories: BrainMemory[]; corpus: CorpusDoc[]; plans: Plan[]; items: PlanItem[]; revisions: PlanRevision[]; runs: PlanRun[]; choices?: PlanChoice[]; serverTime: string }
export const brainBootstrapCloud = () => invoke<BrainSnapshot>('brain_bootstrap');
export const memorySaveCloud = (input: Record<string, unknown>) => invoke<BrainMemory>('memory_save', input);
export const memoryReinforceCloud = (id: string) => invoke<{ memory: BrainMemory; from: string; to: string; promoted: boolean }>('memory_reinforce', { id });
export const corpusSaveCloud = (input: Record<string, unknown>) => invoke<CorpusDoc>('corpus_save', input);
export const corpusGetCloud = (id: string) => invoke<CorpusDoc>('corpus_get', { id });
export const corpusDeleteCloud = (id: string) => invoke('corpus_delete', { id });
export const planGenerateCloud = (input: { title: string; goal: string; planType: string }) => invoke<{ items: { title: string; detail: string; status?: string }[]; source: string }>('plan_generate', input);
export const planSaveCloud = (input: Record<string, unknown>) => invoke<Plan>('plan_save', input);
export const planStatusCloud = (id: string, status: string) => invoke<Plan>('plan_set_status', { id, status });
export const planTickCloud = (id: string) => invoke<{ plan: Plan; run: PlanRun; done: boolean }>('plan_tick', { id });
export const planOwnerConfirmCloud = (planId: string, itemId: string, note: string) => invoke<{ item: PlanItem; alreadyDone?: boolean }>('plan_owner_confirm', { planId, itemId, note });
export const planRollbackCloud = (id: string, version: number) => invoke<{ plan: Plan }>('plan_rollback', { id, version });
export const planChooseCloud = (choiceId: string, optionIndex: number) => invoke<{ id: string; selectedIndex: number }>('plan_choose', { choiceId, optionIndex });
