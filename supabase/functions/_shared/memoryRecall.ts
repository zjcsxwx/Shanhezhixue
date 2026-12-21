import { lexicalGrams } from './corpusRecall.ts';

export interface RecallableMemory { id?: string; type?: string; label: string; detail?: string; locked?: boolean; confidence?: number; updated_at?: string; created_at?: string }

/** 以查询词法相关度优先，锁定与置信作平局权重；没有命中时退回锁定/高置信/近期记忆。 */
export function selectRelevantMemories<T extends RecallableMemory>(query: string, memories: T[], limit = 8): T[] {
  const q = lexicalGrams(query); const unique = new Map<string, T>();
  for (const m of memories) { if (!m || !m.label?.trim()) continue; const key = m.id || `${m.label}\u0000${m.detail || ''}`; if (!unique.has(key)) unique.set(key, m); }
  const scored = [...unique.values()].map((m) => {
    const title = lexicalGrams(m.label); const body = lexicalGrams(m.detail ?? ''); let hit = 0;
    for (const g of q) { if (title.has(g)) hit += 4; else if (body.has(g)) hit += g.length >= 2 ? 1 : 0.2; }
    const quality = (m.locked ? 0.8 : 0) + Math.max(0, Math.min(1, Number(m.confidence ?? 0.7))) * 0.2;
    return { m, hit, quality };
  });
  const matched = scored.filter((x) => x.hit > 0).sort((a, b) => b.hit + b.quality - (a.hit + a.quality));
  if (matched.length >= limit) return matched.slice(0, limit).map((x) => x.m);
  const rest = scored.filter((x) => x.hit <= 0).sort((a, b) => b.quality - a.quality || String(b.m.updated_at || b.m.created_at || '').localeCompare(String(a.m.updated_at || a.m.created_at || '')));
  return [...matched, ...rest].slice(0, limit).map((x) => x.m);
}
