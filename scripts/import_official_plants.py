#!/usr/bin/env python3
"""Rebuild public/data/official_plant_overlay.json from vendor CSV + optional p300 path.
No API keys. Does not modify plant_guilds.json.
"""
from __future__ import annotations
import csv, json, re, argparse
from pathlib import Path
from datetime import datetime, timezone, timedelta

def norm_sci(s: str) -> str:
    s = re.sub(r"\s+", " ", (s or "").strip())
    parts = s.replace("×", "x").split()
    out: list[str] = []
    for p in parts:
        if out and p[:1].isupper() and p not in ("var.", "subsp.", "f.") and not p.startswith(("var", "subsp", "f.")):
            if len(out) >= 2:
                break
        out.append(p)
        if len(out) >= 2 and out[-1] not in ("var.", "subsp.", "f."):
            break
    return " ".join(out[:4]).lower()

def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--app-root", type=Path, default=Path(__file__).resolve().parents[1])
    ap.add_argument("--p300", type=Path, default=Path("/workspace/work/p300.json"))
    args = ap.parse_args()
    root: Path = args.app_root
    guild = json.loads((root / "public/data/plant_guilds.json").read_text(encoding="utf-8"))
    preview_path = root / "vendor/public-plant-src/forest_forest_plants_preview.csv"
    preview = list(csv.DictReader(preview_path.open(encoding="utf-8")))
    p300 = json.loads(args.p300.read_text(encoding="utf-8")) if args.p300.exists() else []
    KST = timezone(timedelta(hours=9))
    now = datetime.now(KST).strftime("%Y-%m-%d %H:%M Asia/Seoul")
    # (same logic as one-shot builder — keep in sync)
    p300_by_ko = {p["국명"].strip(): p for p in p300 if p.get("국명")}
    p300_by_sci: dict[str, dict] = {}
    for p in p300:
        key = norm_sci(p.get("학명전체", ""))
        if key:
            p300_by_sci.setdefault(key, p)
    official_records = []
    for r in preview:
        ko = r["식물명"].strip(); sci = r["학명"].strip()
        kind = "woody" if "목본" in r["구분"] else "herb" if "초본" in r["구분"] else "other"
        official_records.append({
            "id": f"kfs_forest_{r['숲이야기순번']}", "ko": ko, "sci": sci, "sciNorm": norm_sci(sci),
            "category": kind, "categoryLabel": r["구분"], "family": r.get("식물분류군명") or None,
            "habitat": r.get("서식장소") or None, "lifeNote": (r.get("식물의일생") or "")[:500] or None,
            "guide": (r.get("안내") or "")[:300] or None, "sourceOrg": r.get("식물자료제공") or "산림청",
            "registered": r.get("등록일") or None, "dataset": "kfs_forest_plants_15133863",
        })
    enrich = []
    for pl in guild["plants"]:
        entry = {"plantId": pl["id"], "ko": pl["ko"], "sci": pl["sci"], "matches": []}
        for o in official_records:
            if o["ko"] == pl["ko"] or o["sciNorm"] == norm_sci(pl["sci"]):
                entry["matches"].append({"kind": "kfs_forest_preview", "officialId": o["id"], "match": "ko" if o["ko"] == pl["ko"] else "sci"})
                break
        p = p300_by_ko.get(pl["ko"]) or p300_by_sci.get(norm_sci(pl["sci"]))
        if p:
            fields = {k: v for k, v in {
                "section": p.get("section"), "native": p.get("자생여부"), "heightText": p.get("높이m"),
                "light": p.get("광환경"), "soilTexture": p.get("토성"), "drainage": p.get("배수"),
                "soilMoisture": p.get("토양수분"), "hardinessUsdaText": p.get("내한성"),
                "edge": p.get("임연부"), "interior": p.get("임내부"), "pagePdf": p.get("page"),
                "sciFull": p.get("학명전체"), "koOfficial": p.get("국명"),
            }.items() if v not in (None, "")}
            entry["matches"].append({
                "kind": "kna_woodland300", "licenseStatus": "unverified",
                "note": "국립수목원 간행물 『숲정원을 위한 식물 300종』 추출 필드. 이용조건 미확인.",
                "fields": fields, "match": "ko" if p300_by_ko.get(pl["ko"]) else "sci",
            })
        if entry["matches"]:
            enrich.append(entry)
    guild_ko = {p["ko"] for p in guild["plants"]}
    new_official = []
    for o in official_records:
        if o["ko"] in guild_ko:
            continue
        # layer: 구분(목본류/초본류) + 안내 문구에 명시된 교목/관목/아교목만. 근거 없으면 목본/초본만.
        guide = o.get("guide") or ""
        if o["category"] == "herb":
            layer = "초본"  # CSV 구분 초본류
        elif "아교목" in guide:
            layer = "아교목"
        elif "교목" in guide:
            layer = "교목"
        elif "관목" in guide:
            layer = "관목"
        else:
            layer = "목본"  # 구분 목본류만 확인, 세분 미기재
        new_official.append({
            "id": o["id"], "ko": o["ko"], "sci": o["sci"], "layer": layer, "category": o["category"],
            "categoryLabel": o.get("categoryLabel"),
            "height_m": None, "width_m": None, "sun": [], "hardiness": None, "region": "정보 없음",
            "functions": [], "spacing_m": None,
            "sources": [f"산림청_숲에 사는 식물 정보(공공데이터포털 15133863 미리보기) · {o['sourceOrg']}"],
            "estimated": [], "officialOnly": True,
            "officialMeta": {k: o[k] for k in ("family", "habitat", "lifeNote", "guide", "categoryLabel", "registered", "dataset")},
        })
    n_kfs = sum(1 for e in enrich if any(m["kind"] == "kfs_forest_preview" for m in e["matches"]))
    n_kna = sum(1 for e in enrich if any(m["kind"] == "kna_woodland300" for m in e["matches"]))
    n_both = sum(1 for e in enrich if {m["kind"] for m in e["matches"]} >= {"kfs_forest_preview", "kna_woodland300"})
    overlay = {
        "version": "1.1", "generated": now,
        "note": "plant_guilds.json 비변경. provenance 분리. KFS는 포털 공개 미리보기 50행만(전체 179 아님).",
        "inputs": {
            "guildJson": "public/data/plant_guilds.json",
            "kfsPreviewCsv": str(preview_path.relative_to(root)),
            "p300Json": str(args.p300),
            "p300Note": "앱 저장소 밖 경로. 원본 무단 복제하지 않음. 재생성 시 --p300 로 지정.",
        },
        "datasets": [
            {"id": "kfs_forest_plants_15133863", "title": "산림청_숲에 사는 식물 정보", "org": "산림청",
             "detailUrl": "https://www.data.go.kr/data/15133863/fileData.do", "license": "이용허락범위 제한 없음",
             "rowsInBundle": len(official_records), "rowsOnPortalMeta": 179, "access": "portal_public_preview_sample",
             "accessNote": "data.go.kr 파일데이터 상세의 공개 미리보기(표)와 동일한 수준으로 확보한 샘플 50행. 전체 CSV 다운로드·captcha 우회·비공개 API 호출은 하지 않음.",
             "localFile": str(preview_path.relative_to(root))},
            {"id": "kna_woodland300_extract", "title": "숲정원을 위한 식물 300종 추출", "org": "국립수목원",
             "detailUrl": "local extract only — 공식 배포 URL·이용조건 미확인", "license": "미확인",
             "rowsInBundle": len(p300), "access": "local_extract_json",
             "sourcePath": str(args.p300),
             "accessNote": "박스 경로 p300.json 참조만. 앱 public에 원문 PDF/JSON 대량 복제 없음. UI는 매칭 필드 요약+disclaimer."},
        ],
        "guildEnrichment": enrich, "officialCatalog": official_records, "officialNewPlants": new_official,
        "stats": {
            "guildPlants": len(guild["plants"]),
            "guildWithAnyOfficialMatch": len(enrich),
            "guildWithKfsPreview": n_kfs,
            "guildWithKna300": n_kna,
            "guildWithBothKfsAndKna": n_both,
            "guildMatchUnionExplain": f"{len(enrich)} = {n_kfs}(KFS)+{n_kna}(kna)−{n_both}(교집합)",
            "officialPreviewRows": len(official_records),
            "officialPreviewRowsNote": "KFS CSV 미리보기 50행(포털 메타 179의 일부)",
            "officialNewSelectable": len(new_official),
        },
    }
    out = root / "public/data/official_plant_overlay.json"
    out.write_text(json.dumps(overlay, ensure_ascii=False, indent=2), encoding="utf-8")
    print("wrote", out, overlay["stats"])

if __name__ == "__main__":
    main()
