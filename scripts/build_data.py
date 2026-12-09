#!/usr/bin/env python3
"""苗字データのビルドスクリプト。

元データを取得・加工して public/data/ に JSON を書き出す。

    python3 scripts/build_data.py

入力の差し替え（例：名字由来net から正式にデータ提供を受けた場合）は、
環境変数でファイルパスか URL を渡すだけで済むようにしてある。

    COMMON_CSV=path/to/new.csv python3 scripts/build_data.py

COMMON_CSV の形式：「漢字,推定人数,ひらがな,ローマ字」（ヘッダーなし）。
"""

from __future__ import annotations

import gzip
import json
import os
import re
import sys
import unicodedata
import urllib.request
import xml.etree.ElementTree as ET
from collections import OrderedDict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / "scripts" / ".cache"
OUT = ROOT / "public" / "data"

COMMON_CSV = os.environ.get(
    "COMMON_CSV",
    "https://raw.githubusercontent.com/shuheilocale/japanese-personal-name-dataset/main/"
    "japanese_personal_name_dataset/dataset/last_name_org.csv",
)
JMNEDICT = os.environ.get("JMNEDICT", "http://ftp.edrdg.org/pub/Nihongo/JMnedict.xml.gz")
BLOCKLIST = ROOT / "data" / "blocklist.txt"
VARIANTS = ROOT / "data" / "variants.json"

MAX_LEN = 4  # 5文字以上は除外

KANJI_RE = re.compile(r"[㐀-䶿一-鿿豈-﫿\U00020000-\U0003134f]")
# 苗字として許す文字：漢字・かな・々〆ヶヵー
ALLOWED_RE = re.compile(
    r"^[㐀-䶿一-鿿豈-﫿\U00020000-\U0003134f"
    r"ぁ-ゖァ-ヺ々〆ヶヵー]+$"
)


def fetch(src: str) -> Path:
    """URL ならキャッシュにダウンロード、パスならそのまま返す。"""
    if not re.match(r"^https?://", src):
        return Path(src)
    CACHE.mkdir(parents=True, exist_ok=True)
    dest = CACHE / src.rsplit("/", 1)[-1]
    if not dest.exists():
        print(f"download {src}", file=sys.stderr)
        urllib.request.urlretrieve(src, dest)
    return dest


def load_variants() -> dict[str, str]:
    return json.loads(VARIANTS.read_text(encoding="utf-8"))["map"]


def normalize(s: str, variants: dict[str, str]) -> str:
    s = unicodedata.normalize("NFKC", s.strip())
    return "".join(variants.get(c, c) for c in s)


def build_common(variants: dict[str, str]) -> list[dict]:
    path = fetch(COMMON_CSV)
    rows = []
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        line = line.strip()
        if not line:
            continue
        k, n, y, r = [c.strip() for c in line.split(",")[:4]]
        rows.append({"k": k, "n": int(n), "y": [y], "r": r})
    rows.sort(key=lambda x: -x["n"])
    # 同人数は同順位
    prev_n, prev_rank = None, 0
    for i, row in enumerate(rows, 1):
        if row["n"] != prev_n:
            prev_rank, prev_n = i, row["n"]
        row["rank"] = prev_rank
    return rows


def build_rare(common: list[dict], variants: dict[str, str]) -> list[dict]:
    path = fetch(JMNEDICT)
    common_norm = {normalize(c["k"], variants) for c in common}
    block = set()
    if BLOCKLIST.exists():
        block = {
            l.strip()
            for l in BLOCKLIST.read_text(encoding="utf-8").splitlines()
            if l.strip() and not l.startswith("#")
        }

    merged: "OrderedDict[str, list[str]]" = OrderedDict()
    stats = {"surname_entries": 0, "in_common": 0, "no_kanji": 0, "too_long": 0, "bad_chars": 0, "blocked": 0}

    # JMnedict は DTD 内でエンティティ（&surname; など）を定義している。
    # expat は内部サブセットのエンティティを展開するので、name_type は "family or surname" になる。
    with gzip.open(path, "rb") as f:
        for _, el in ET.iterparse(f, events=("end",)):
            if el.tag != "entry":
                continue
            types = [t.text or "" for t in el.iter("name_type")]
            if not any("surname" in t for t in types):
                el.clear()
                continue
            stats["surname_entries"] += 1
            kebs = [k.text for k in el.iter("keb") if k.text]
            rebs = []
            for r in el.iter("r_ele"):
                reb = r.findtext("reb")
                restr = [x.text for x in r.iter("re_restr")]
                rebs.append((reb, restr))
            for keb in kebs:
                if not KANJI_RE.search(keb):
                    stats["no_kanji"] += 1
                    continue
                if len(keb) > MAX_LEN:
                    stats["too_long"] += 1
                    continue
                if not ALLOWED_RE.match(keb):
                    stats["bad_chars"] += 1
                    continue
                if keb in block:
                    stats["blocked"] += 1
                    continue
                if normalize(keb, variants) in common_norm:
                    stats["in_common"] += 1
                    continue
                # 旧字体違い（黒濱／黒浜など）は1件にまとめる。表記は通常の字体を優先する。
                key = normalize(keb, variants)
                if key not in merged:
                    merged[key] = {"k": keb, "y": []}
                elif keb == key:
                    merged[key]["k"] = keb
                ys = merged[key]["y"]
                for reb, restr in rebs:
                    if reb and (not restr or keb in restr) and reb not in ys:
                        ys.append(reb)
            el.clear()

    rare = [{"k": v["k"], "y": v["y"]} for v in merged.values() if v["y"]]
    print("JMnedict:", json.dumps(stats, ensure_ascii=False), file=sys.stderr)
    return rare


def write(name: str, data) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    p = OUT / name
    raw = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    p.write_bytes(raw)
    gz = len(gzip.compress(raw, 9))
    print(f"{name}: {len(data):,} 件 / {len(raw)/1024:,.1f} KiB (gzip {gz/1024:,.1f} KiB)", file=sys.stderr)


def main() -> None:
    variants = load_variants()
    common = build_common(variants)
    rare = build_rare(common, variants)
    write("common.json", common)
    write("rare.json", rare)


if __name__ == "__main__":
    main()
