import assert from 'node:assert/strict';
import { advanceAutonomousItems, appendIterationItems, normalizePlanItems, parsePlanSteps, planTemplate, reinforceMemory, snapshotPlan } from '../../supabase/functions/_shared/brainCore.ts';
let m = reinforceMemory('short', 0.55, 0.15); assert.equal(m.tier, 'short'); assert.equal(m.strength, 0.7); assert.equal(m.promoted, false);
m = reinforceMemory(m.tier, m.strength, 0.15); assert.equal(m.tier, 'long'); assert.equal(m.promoted, true);
m = reinforceMemory('long', 0.8, 0.15); assert.equal(m.tier, 'foundation'); assert.equal(m.promoted, true); assert.equal(m.strength, 0.95);
assert.equal(m.strength, 0.95);
assert.deepEqual(parsePlanSteps('1. 精读\n- 复盘\n\n3、练习'), [{ title: '精读', detail: '', status: 'pending' }, { title: '复盘', detail: '', status: 'pending' }, { title: '练习', detail: '', status: 'pending' }]);
assert.equal(planTemplate('owner', '笔译').length, 5); assert.equal(planTemplate('autonomous', '笔译').length, 5);
let items = planTemplate('autonomous', '笔译');
let a = advanceAutonomousItems(items); assert.equal(a.action, 'step_started'); assert.equal(a.items[0].status, 'in_progress');
a = advanceAutonomousItems(a.items); assert.equal(a.action, 'step_complete_next_started'); assert.equal(a.items[0].status, 'done'); assert.equal(a.items[1].status, 'in_progress');
let loop = a.items; for (let i = 0; i < 8; i++) { const step = advanceAutonomousItems(loop); loop = step.items; if (step.finishedCycle) { assert.equal(step.action, 'cycle_completed'); break; } }
const grown = appendIterationItems(loop, 1); assert.equal(grown.length, 7); assert.equal(grown[5].status, 'in_progress'); assert.equal(grown[6].status, 'pending');
const snap = snapshotPlan({ title: 'A', goal: 'G', plan_type: 'autonomous', status: 'active', version: 2 }, grown); assert.equal(snap.items.length, 7); assert.equal(snap.version, 2);
const kept = normalizePlanItems([{ title: '复盘', status: 'done', result: '真实产出', result_meta: { executor: 'model' } }])[0]; assert.equal(kept.result, '真实产出'); assert.equal(kept.result_meta.executor, 'model'); assert.equal(snapshotPlan({ title: 'A', version: 1 }, [kept]).items[0].result, '真实产出');
assert.equal(normalizePlanItems([{ title: 'x', status: 'bad' }])[0].status, 'pending');
console.log('brain selftest PASS · short→long→foundation · plan parsing/templates · autonomous tick loop · iteration snapshot');
