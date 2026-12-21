"""本机 faster-whisper 完整音频转写。仅输出本地 JSON，不上传音频。"""
import json, os, sys, time, wave
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
sys.path.insert(0, os.path.join(ROOT,'_asr_deps'))
from faster_whisper import WhisperModel
import numpy as np
bv=sys.argv[1]; audio=os.path.join(ROOT,'_asr_audio',bv+'.wav'); out=os.path.join(ROOT,'_asr_audio',bv+'.asr.json')
model=WhisperModel(os.environ.get('ASR_MODEL','small'),device='cpu',compute_type='int8',download_root=os.path.join(ROOT,'_asr_models'))
with wave.open(audio,'rb') as wf: samples=np.frombuffer(wf.readframes(wf.getnframes()),dtype=np.int16).astype(np.float32)/32768.0
segments,info=model.transcribe(samples,beam_size=2,word_timestamps=False,vad_filter=False)
rows=[]; start=time.time()
with open(out+'.partial','w',encoding='utf-8') as f:
    for s in segments:
        rows.append({'start':round(s.start,2),'end':round(s.end,2),'text':s.text.strip()})
        f.write(json.dumps(rows[-1],ensure_ascii=False)+'\n'); f.flush()
        if len(rows)%50==0: print(json.dumps({'bv':bv,'segments':len(rows),'last':rows[-1]['end'],'elapsed':round(time.time()-start)}),flush=True)
payload={'bvid':bv,'model':os.environ.get('ASR_MODEL','small'),'language':info.language,'duration':round(info.duration,2),'segments':rows,'text':''.join(r['text'] for r in rows)}
with open(out,'w',encoding='utf-8') as f: json.dump(payload,f,ensure_ascii=False)
print(json.dumps({'done':bv,'segments':len(rows),'language':info.language,'duration':payload['duration'],'chars':len(payload['text']),'elapsed':round(time.time()-start)},ensure_ascii=False),flush=True)
