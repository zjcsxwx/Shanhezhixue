import { supabase } from '../lib/supabase';
import type { ButlerState } from '../lib/butlerTypes';
import { createInitialButlerState } from '../lib/butlerSeed';
import { mapCloudSnapshot } from '../lib/butlerCloudMap';

export async function invoke<T = any>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke('butler-core', { body: { action, ...payload } });
  if (error) {
    let detail = error.message || 'functions_invoke_failed';
    try {
      const ctx = (error as unknown as { context?: Response }).context;
      if (ctx) {
        const body = await ctx.clone().json().catch(() => null);
        if (body?.error) detail = String(body.error);
      }
    } catch { /* 保留原始错误消息 */ }
    throw new Error(detail);
  }
  if (!data?.ok) throw new Error(String(data?.error ?? 'butler_core_error'));
  return data.data as T;
}

/** 云端模式只会在已登录且 butler-core 已部署时可成功初始化；失败由调用方保留本地演示。 */
export async function bootstrapButlerCloud(): Promise<{ state: ButlerState; raw: any }> {
  const raw = await invoke<any>('bootstrap');
  return { state: mapCloudSnapshot(raw, createInitialButlerState()), raw };
}

export async function commandButlerCloud(text: string): Promise<{ reply: string; changed?: boolean; approval_id?: string }> {
  const result = await invoke<any>('command', { text });
  return { reply: String(result?.reply ?? ''), changed: Boolean(result?.changed), approval_id: result?.approval_id };
}

export async function decideButlerCloud(id: string, approve: boolean): Promise<{ ok: boolean; message: string }> {
  return invoke('decide', { id, approve });
}

export async function refreshLearningCloud(): Promise<{ id: string; status: string }> {
  return invoke('refresh_learning');
}

export async function generatePracticeCloud(force = false): Promise<{ id: string; source: string; count?: number }> {
  return invoke('generate_practice', { force });
}

export async function resourceStatusCloud(id: string, status: 'new' | 'saved' | 'done'): Promise<void> {
  await invoke('resource_status', { id, status });
}

export async function updatePersonaCloud(persona: ButlerState['persona']): Promise<ButlerState['persona']> {
  return invoke('update_persona', { persona });
}

export async function addMemoryCloud(detail: string, type: 'preference' | 'procedure' = 'preference'): Promise<void> {
  await invoke('add_memory_direct', { detail, type });
}

export async function updateMemoryCloud(id: string, patch: { label?: string; detail?: string; locked?: boolean }): Promise<void> {
  await invoke('update_memory_direct', { id, patch });
}

export async function deleteMemoryCloud(id: string): Promise<void> {
  await invoke('delete_memory_direct', { id });
}

export async function submitPracticeCloud(answers: Record<string, { answer: string }>): Promise<{ submitted: boolean; count: number }> {
  return invoke('practice_submit', { answers: Object.fromEntries(Object.entries(answers).map(([id, a]) => [id, a.answer])) });
}

export interface StudyTask { id: string; title: string; task_kind: string; linked_type?: string | null; linked_id?: string | null; difficulty?: string; priority?: number; estimated_minutes?: number; due_at?: string | null; status: string; progress?: number; evidence?: Record<string, unknown>; source?: string }
export async function syncStudyTasksCloud(): Promise<{ tasks: StudyTask[]; nudge: { pending: number; due: number; today: number; minutes: number; top: StudyTask[] }; syncedAt: string; rule: string }> { return invoke('study_tasks_sync', {}); }
export async function listStudyTasksCloud(): Promise<{ tasks: StudyTask[]; nudge: { pending: number; due: number; today: number; minutes: number; top: StudyTask[] }; syncedAt: string; rule: string }> { return invoke('study_tasks_list', {}); }
export async function updateStudyTaskCloud(input: { id: string; op: 'start'|'snooze'|'complete'|'skip'|'reopen'; minutes?: number; note?: string }): Promise<StudyTask> { return invoke('study_task_update', input); }
export async function requestResourcePublishCloud(resourceId: string): Promise<{ id?: string; alreadyPublic?: boolean }> { return invoke('resource_request_publish', { resourceId }); }
export interface BiliAutomationRules { paused: boolean; search_enabled: boolean; transcribe_enabled: boolean; favorite_enabled: boolean; comment_enabled: boolean; dm_enabled: boolean; favorite_media_id?: string | null; dm_allowlist: string[]; max_comments_hour: number; max_dms_day: number; updated_at?: string }
export interface BiliSocialAction { id: string; action_type: string; target_bvid?: string; target_mid?: string; status: string; external_id?: string; error?: string; content?: string; sent_at?: string; created_at: string }
export async function biliAutomationGetCloud(): Promise<{ rules: BiliAutomationRules; configured: boolean; actions: BiliSocialAction[]; note: string }> { return invoke('bili_automation_get', {}); }
export async function biliAutomationSaveCloud(input: Record<string, unknown>): Promise<BiliAutomationRules> { return invoke('bili_automation_save', input); }
export async function biliDiscoveryRequestCloud(): Promise<{ reused: boolean; jobId: string; status: string; keywords: string[] }> { return invoke('bili_discovery_request', {}); }

export async function nodeRegisterCloud(name: string): Promise<{ node: { id: string; name: string }; token: string; notice: string }> {
  return invoke('node_register', { name, appVersion: 'web-0.1.0' });
}

export async function recordFeedbackCloud(input: { verdict: 'helpful' | 'too_direct' | 'too_vague' | 'off_tone' | 'wrong'; messageId?: string; excerpt?: string; note?: string }): Promise<{ id: string; kind: string; label: string; confidence: number; confirmed: boolean }> {
  return invoke('record_feedback', input);
}
