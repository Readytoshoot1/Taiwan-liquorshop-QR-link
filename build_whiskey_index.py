"""whiskey_information/ 폴더의 *.json 목록을 whiskey_information/index.json 으로 만든다.

사이트(whiskey.js)는 폴더 안 파일 목록을 직접 알 수 없어서 이 목록 파일을 읽는다.
새 JSON을 폴더에 넣거나 지운 뒤 `python build_whiskey_index.py` 를 실행한다.
"""
import json
import sys
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
folder = Path(__file__).parent / "whiskey_information"
files = []
for path in sorted(folder.glob("*.json")):
    if path.name == "index.json":
        continue
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as e:
        print(f"JSON 문법 오류, 건너뜀: {path.name} ({e})")
        continue
    meta = data.get("meta") or data.get("metadata") or data.get("series_info") or {}
    if isinstance(data.get("generations"), list) and isinstance(data.get("identification_flow"), list):
        items = [e for g in data["generations"] for e in g.get("taiwan_editions", [])]
        kind = "구분 가이드"
    elif isinstance(data.get("events"), list):
        items = data["events"]
        kind = "행사 일정"
    else:
        items = data.get("releases") if isinstance(data.get("releases"), list) else data.get("batches")
        kind = "배치"
    if not isinstance(items, list):
        print(f"'releases', 'batches', 'events' 또는 'generations'+'identification_flow' 목록이 없어 건너뜀: {path.name}")
        continue
    files.append(path.name)
    for img in meta.get("images") or []:
        if not (folder / img.get("file", "")).is_file():
            print(f"  이미지 파일을 찾지 못함: {path.name} → {img.get('file')}")
    title = (
        data.get("series_ko") or data.get("series") or meta.get("title_ko") or meta.get("title") or meta.get("product_name") or meta.get("name_ko")
    )
    print(f"  {path.name}: {title} · {len(items)}개 ({kind})")

(folder / "index.json").write_text(
    json.dumps({"files": files}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n"
)
print(f"index.json 저장: 시리즈 {len(files)}개")
