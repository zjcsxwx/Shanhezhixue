# -*- coding: utf-8 -*-
"""把用户点名的本机 DSH 规则、提示词、语料画像与个人档案导入私人云端语料库。
仅输出数量与文件名，不打印正文。需要环境变量 SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / OWNER_ID。
"""
import json, os, sys, urllib.request, urllib.parse
from pathlib import Path
from docx import Document
from docx.oxml.ns import qn
sys.stdout.reconfigure(encoding="utf-8")
BASE = os.environ["SUPABASE_URL"].rstrip("/")
KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
OWNER = os.environ["OWNER_ID"]
H = {"apikey": KEY, "Authorization": "Bearer " + KEY, "Content-Type": "application/json", "Prefer": "return=representation"}
HOME = Path.home()
GROWTH = Path(r"D:\Administrator\Documents\SDGYR\个人成长档案梳理")

def extract_docx(path):
    doc = Document(str(path))
    paras = []
    for p in doc.element.body.iter(qn("w:p")):
        text = "".join(t.text or "" for t in p.iter(qn("w:t"))).strip()
        if text:
            paras.append(text)
    return "\n".join(paras)

def read_text(path):
    raw = path.read_bytes()
    for enc in ("utf-8-sig", "utf-8", "gb18030"):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    return raw.decode("utf-8", errors="ignore")

items = []
def add(title, content, kind, tags, source, source_name):
    content = (content or "").replace("\r\n", "\n").strip()[:80000]
    if not content:
        print("SKIP_EMPTY", title)
        return
    items.append({"title": title[:160], "content": content, "kind": kind, "tags": tags, "source_name": source_name[:200]})

add("DSH 核心规则 · AGENTS", read_text(HOME / ".dsh" / "AGENTS.md"), "method", ["DSH规则", "核心规则", "AGENTS"], "dsh-core", "~/.dsh/AGENTS.md")
add("写作倾向与偏好", read_text(HOME / ".agents" / "corpus" / "profile" / "写作倾向与偏好.md"), "method", ["语料库", "画像", "写作偏好"], "corpus-profile", "~/.agents/corpus/profile/写作倾向与偏好.md")
add("文风画像", read_text(HOME / ".agents" / "corpus" / "profile" / "文风画像.md"), "method", ["语料库", "画像", "文风"], "corpus-profile", "~/.agents/corpus/profile/文风画像.md")
add("全局写作人设旧提示词", read_text(HOME / ".agents" / "corpus" / "prompts" / "prompt-persona-old.txt"), "method", ["语料库", "提示词", "人设"], "corpus-prompt", "~/.agents/corpus/prompts/prompt-persona-old.txt")
proj_agents = Path(__file__).resolve().parents[2] / "AGENTS.md"
if proj_agents.exists():
    add("山河智学项目协作规则", read_text(proj_agents), "method", ["DSH规则", "项目规则"], "project-rules", "project/AGENTS.md")
for path in sorted(GROWTH.iterdir(), key=lambda p: p.name):
    if not path.is_file() or path.suffix.lower() not in (".docx", ".txt"):
        continue
    text = extract_docx(path) if path.suffix.lower() == ".docx" else read_text(path)
    add(path.stem, text, "excerpt", ["个人成长档案", "语料库", path.suffix.lower().lstrip(".")], "growth-archive", str(path))

if os.environ.get("DUMP_FILE"):
    Path(os.environ["DUMP_FILE"]).write_text(json.dumps({"owner": OWNER, "items": items}, ensure_ascii=False), encoding="utf-8")
    print(json.dumps({"dumped": len(items), "file": os.environ["DUMP_FILE"]}, ensure_ascii=False))
    raise SystemExit(0)

url = BASE + "/rest/v1/butler_corpus_documents"
existing_req = urllib.request.Request(url + "?select=id,title,source_name&owner_id=eq." + urllib.parse.quote(OWNER), headers=H)
existing = json.loads(urllib.request.urlopen(existing_req, timeout=30).read().decode("utf-8"))
by_source = {(x.get("title"), x.get("source_name")): x["id"] for x in existing}
inserted = updated = 0
for item in items:
    row = {**item, "owner_id": OWNER, "status": "active"}
    key = (item["title"], item["source_name"])
    if key in by_source:
        req = urllib.request.Request(url + "?id=eq." + by_source[key], data=json.dumps(row, ensure_ascii=False).encode("utf-8"), headers=H, method="PATCH")
        updated += 1
    else:
        req = urllib.request.Request(url, data=json.dumps(row, ensure_ascii=False).encode("utf-8"), headers=H, method="POST")
        inserted += 1
    urllib.request.urlopen(req, timeout=60).read()
    print("OK", item["source_name"].split("\\")[-1].split("/")[-1], len(item["content"]))
print(json.dumps({"total": len(items), "inserted": inserted, "updated": updated}, ensure_ascii=False))
