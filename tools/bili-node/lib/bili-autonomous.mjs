import { BiliRiskError, riskCodeOf } from './safety.mjs';
import { makeCookieHeader } from './bili-readonly.mjs';
const UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
/** 独立的写操作客户端；只读客户端仍永久禁止写方法。Cookie/CSRF 只在本机内存与请求体，不写日志。 */
export class BiliAutonomousClient {
  constructor(cred,{fetchImpl=globalThis.fetch,sleep,minGapMs=10000}={}){if(!cred?.sessdata||!cred?.bili_jct)throw new Error('MISSING_BILI_WRITE_CREDENTIALS');this.cred=cred;this.fetchImpl=fetchImpl;this.sleep=sleep??((ms)=>new Promise(r=>setTimeout(r,ms)));this.minGapMs=Math.max(3000,minGapMs);this.last=0;}
  async #post(url,params){const wait=this.last+this.minGapMs-Date.now();if(wait>0)await this.sleep(wait);this.last=Date.now();const body=new URLSearchParams();for(const[k,v]of Object.entries(params))body.set(k,String(v));body.set('csrf',this.cred.bili_jct);const r=await this.fetchImpl(url,{method:'POST',headers:{'user-agent':UA,cookie:makeCookieHeader(this.cred),referer:'https://www.bilibili.com/','content-type':'application/x-www-form-urlencoded',origin:'https://www.bilibili.com'},body});if(!r.ok)throw new Error(`BILI_WRITE_HTTP_${r.status}`);const j=await r.json();if(j?.code!==0){if([-352,-412,-101].includes(Number(j.code)))throw new BiliRiskError(`Bili risk: ${String(j.message??'').slice(0,80)}`,riskCodeOf(j.code));throw new Error(`BILI_WRITE_${j.code}:${String(j?.message??'').slice(0,80)}`);}return j.data??{};}
  /** 添加到节点已解析的收藏夹；重复收藏由上游返回已存在，不自动删除。 */
  async addFavorite({aid,mediaId}){if(!Number.isFinite(Number(aid))||!String(mediaId??'').trim())throw new Error('INVALID_FAVORITE_TARGET');return this.#post('https://api.bilibili.com/x/v3/favorite/add',{rid:Number(aid),type:2,add_media_ids:String(mediaId)});}
  /** 仅评论已核验正文且通过内容策略的视频；message 纯文本，无链接引流。 */
  async postComment({aid,message}){const text=String(message??'').trim();if(!Number.isFinite(Number(aid))||text.length<2||text.length>600)throw new Error('INVALID_COMMENT');return this.#post('https://api.bilibili.com/x/v2/reply/add',{oid:Number(aid),type:1,message:text,plat:1});}
  /** 私信只允许节点调用方传入已授权 receiverId；消息纯文本≤500字。 */
  async sendMessage({receiverId,content}){const text=String(content??'').trim();if(!/^\d+$/.test(String(receiverId??''))||text.length<1||text.length>500)throw new Error('INVALID_DM');return this.#post('https://api.bilibili.com/web_im/web_im/send_msg',{'msg[receiver_id]':String(receiverId),'msg[msg_type]':1,'msg[content]':text,dev_id:'0'});}
}
