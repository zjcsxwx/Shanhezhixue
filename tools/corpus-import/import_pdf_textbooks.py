# -*- coding: utf-8 -*-
"""将指定的笔译理论与实践 PDF 提取为纯文本语料载荷（不直接联网；之后由 upload-dumped.mjs 上传）。"""
import json, os, re, sys
from pathlib import Path
from pypdf import PdfReader
sys.stdout.reconfigure(encoding="utf-8")
src = Path(r"D:\Administrator\Documents\SDGYR\笔译理论与实践")
names = [
    "笔译理论与实践1-词语与语境(1).pdf", "笔译理论与实践-概述-词语与词义.pdf", "翻译材料 6.pdf",
    "翻译材料-词义与增删.pdf", "翻译材料-词组.pdf", "翻译材料-限定词 I.pdf", "句子成分转换-主语(2).pdf",
]
items = []
for name in names:
    path = src / name
    reader = PdfReader(str(path)); pages = []
    for i, page in enumerate(reader.pages, 1):
        text = page.extract_text() or ""
        lines = [re.sub(r"[ \t]+", " ", x).strip() for x in text.splitlines()]
        lines = [x for x in lines if x]
        if lines:
            pages.append(f"【第 {i} 页】\n" + "\n".join(lines))
    content = "\n\n".join(pages).strip()[:80000]
    if len(content) < 20:
        raise RuntimeError("PDF 提取文字过少，需要 OCR：" + name)
    stem = path.stem
    is_case = "翻译材料" in stem or "句子成分" in stem
    items.append({
        "title": "教材 · " + stem, "kind": "case" if is_case else "method",
        "tags": ["教材", "笔译理论与实践", "PDF导入", "词语与语境" if not is_case else "翻译实践"],
        "content": content, "source_name": str(path)[:200],
        "metadata": {"origin": "local_pdf_textbook", "sourceFile": name, "pages": len(reader.pages), "chars": len(content)},
    })
    print("EXTRACTED", len(reader.pages), len(content), name)
Path(os.environ["DUMP_FILE"]).write_text(json.dumps({"owner": os.environ["OWNER_ID"], "items": items}, ensure_ascii=False), encoding="utf-8")
print(json.dumps({"textbooks": len(items)}, ensure_ascii=False))
