import crypto from 'node:crypto';
export function actionHash(text){return crypto.createHash('sha256').update(String(text??'').trim()).digest('hex');}
export function idempotencyKey(action,{bvid='',mid='',content=''}){return `${action}:${bvid}:${mid}:${content?actionHash(content).slice(0,16):'none'}`;}
const ENABLE={favorite_add:'favorite_enabled',comment_post:'comment_enabled',dm_send:'dm_enabled',search:'search_enabled',transcribe:'transcribe_enabled',summarize:'transcribe_enabled'};
/** 发送前统一门禁；只读取规则和审计记录，不修改状态。主人暂停时全部外部动作阻断。 */
export function preflightAction(rules,action,target,recentActions=[],now=Date.now()){
  if(!rules||rules.paused)return{allow:false,reason:'paused'}; if(!ENABLE[action]||!rules[ENABLE[action]])return{allow:false,reason:'action_disabled'};
  if(action==='dm_send'&&(!target.mid||!(rules.dm_allowlist??[]).map(String).includes(String(target.mid))))return{allow:false,reason:'dm_recipient_not_allowlisted'};
  if(action==='favorite_add'&&!String(rules.favorite_media_id??'').trim())return{allow:false,reason:'favorite_folder_not_configured'};
  const sent=recentActions.filter(a=>a.action_type===action&&a.status==='sent'); const hour=sent.filter(a=>now-Date.parse(a.sent_at)>=0&&now-Date.parse(a.sent_at)<3600_000).length; const day=sent.filter(a=>now-Date.parse(a.sent_at)>=0&&now-Date.parse(a.sent_at)<86400_000).length;
  if(action==='comment_post'&&hour>=Number(rules.max_comments_hour??3))return{allow:false,reason:'hourly_comment_limit'}; if(action==='dm_send'&&day>=Number(rules.max_dms_day??5))return{allow:false,reason:'daily_dm_limit'};
  if(['comment_post','dm_send','favorite_add'].includes(action)){const key=idempotencyKey(action,target); if(recentActions.some(a=>a.idempotency_key===key&&a.status==='sent'))return{allow:false,reason:'already_sent'};}
  return{allow:true,reason:'ok'};
}
export function commentDraft(resource,style='helpful_summary'){const title=String(resource?.title??'').slice(0,60);const points=(resource?.takeaways??[]).slice(0,2).map((x)=>String(x).slice(0,60));return [`看完并核对了《${title}》的完整字幕，整理两条要点：`,...points.map((x,i)=>`${i+1}. ${x}`),'结合自己译文对照使用更有效。'].join('\n').slice(0,600);}
