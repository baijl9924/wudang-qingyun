#!/usr/bin/env python3
"""
Reproducible self-hosted web font builder & glyph-coverage verifier for 《青云问道 · 武当》.

All 6 font families (7 WOFF2 files) in public/fonts/ are 100% SIL Open Font License 1.1:
  1. WudangSerif   (variable 400..700) — Noto Serif SC        -> wudang-serif.woff2
  2. WudangSans    (variable 400..600) — Noto Sans SC         -> wudang-sans.woff2
  3. WudangKai     (400 / 500)         — LXGW WenKai (霞鹜文楷) -> wudang-kai-{regular,medium}.woff2
  4. WudangPlaque  (400)               — Ma Shan Zheng (马善政) -> wudang-plaque.woff2
  5. WudangSeal    (400)               — Kaiyuan Small Seal    -> wudang-seal.woff2
  6. WudangDisplay (variable 400..600) — Cormorant Garamond    -> wudang-display.woff2 (tabular lining figures baked)

Usage:
  python scripts/subset_fonts.py --check
  python scripts/subset_fonts.py --build --sources <dir-with-ttf-and-kaiyuan-seal>
"""

from __future__ import annotations

import argparse
import io
import re
import sys
from pathlib import Path
from typing import Iterable

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.areaPen import AreaPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.recordingPen import RecordingPen
from fontTools.pens.reverseContourPen import ReverseContourPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.subset import Options, Subsetter
from fontTools.svgLib.path import parse_path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

REPO_ROOT = Path(__file__).resolve().parent.parent
PUBLIC_FONTS = REPO_ROOT / "public" / "fonts"

# Complete safety character pool for runtime-generated Daoist calendar, numerals, and punctuation.
SAFETY_CHARS = (
    "".join(chr(c) for c in range(0x20, 0x7F))
    + "甲乙丙丁戊己庚辛壬癸子丑寅卯辰巳午未申酉戌亥"
    + "小寒大寒立春雨水惊蛰春分清明谷雨立夏小满芒种夏至小暑大暑立秋处暑白露秋分寒露霜降立冬小雪大雪冬至"
    + "零壹贰叁肆伍陆柒捌玖拾佰仟萬万〇一二三四五六七八九十百千初正刻息第百昼夜时辰真太阳历纪"
    + "·—–…「」『』《》（）【】、，。；：！？°′″×↗←→↑↓©™•‘’“”−⌘〇｜　"
)

# 3D architectural Ming plaque titles (pure Hanzi + space; Ma Shan Zheng omits middot)
PLAQUE_CHARS = (
    "金殿紫霄福地一天门二三两仪龙头香武当山大岳太和宫复真观南岩太子坡玉虚宫磨针井玄岳门青云问道 "
)

# Exact 31 Small Seal characters mapped to verified Unicode 18.0 Seal block SVGs in Kaiyuan Small Seal
SEAL_SVG_MAP: dict[str, str] = {
    "武": "u3F578",  # 止戈為武
    "当": "u3F929",  # 當
    "启": "u3D90D",  # 啟
    "太": "u3F13D",  # 夳 (古文太/泰)
    "和": "u3D3BF",  # 咊 (說文和正字)
    "谦": "u3D6E6",  # 謙
    "观": "u3E8BD",  # 觀
    "泰": "u3F13C",  # 𡙌 (說文大+廾+水=泰正字)
    "丰": "u3DE1E",  # 豐
    "道": "u3D55D",  # 道
    "安": "u3E4C3",  # 安
    "静": "u3DE87",  # 靜
    "福": "u3D01E",  # 福
    "云": "u3F1ED",  # 雲
    "山": "u3EA5A",  # 山
    "玄": "u3DB5D",  # 玄
    "清": "u3F041",  # 清
    "明": "u3E38F",  # 朙/明
    "归": "u3D4B4",  # 歸
    "松": "u3E037",  # 松
    "韵": "u3D7B8",  # 韻
    "崖": "u3EAA5",  # 崖
    "问": "u3D3BC",  # 問
    "鼎": "u3E3C8",  # 鼎
    "构": "u3E08C",  # 構
    "香": "u3E446",  # 香 (黍下甘)
    "势": "u3F970",  # 勢
    "极": "u3E090",  # 極
    "殿": "u3D8E4",  # 殿
    "赏": "u3E204",  # 賞
    "笺": "u3DD24",  # 箋
}

# Editorial display numerals & Latin tokens (omits '·' so middots stay CJK-centered in WudangSerif)
DISPLAY_CHARS = "".join(chr(c) for c in range(0x20, 0x7F)) + "°′″×–—"

BLOCK_COMMENT_RE = re.compile(r"/\*.*?\*/", re.DOTALL)
HTML_COMMENT_RE = re.compile(r"<!--.*?-->", re.DOTALL)


def strip_code_comments(text: str, ext: str) -> str:
    """Remove HTML/CSS/TS comments without touching https:// URLs."""
    if ext == ".html":
        return HTML_COMMENT_RE.sub("", text)
    text = BLOCK_COMMENT_RE.sub("", text)
    kept: list[str] = []
    for line in text.splitlines():
        stripped = line.lstrip()
        if stripped.startswith("//") or stripped.startswith("*"):
            continue
        kept.append(line)
    return "\n".join(kept)


def extract_chars(paths: Iterable[Path], *, strip_comments_exts: set[str]) -> set[str]:
    chars: set[str] = set()
    for path in paths:
        if not path.exists():
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        if path.suffix in strip_comments_exts:
            text = strip_code_comments(text, path.suffix)
        for ch in text:
            cp = ord(ch)
            if cp >= 0x20 and not (0x7F <= cp <= 0x9F):
                chars.add(ch)
    return chars


def collect_site_corpus(repo_root: Path = REPO_ROOT) -> set[str]:
    """Scan all active rendered HTML, JSON, TS, and CSS sources to extract site characters."""
    files: list[Path] = [
        repo_root / "index.html",
        repo_root / "public" / "404.html",
    ]
    data_dir = repo_root / "public" / "data"
    if data_dir.exists():
        files.extend(sorted(data_dir.glob("*.json")))
    real_v7 = repo_root / "public" / "real_v7"
    if real_v7.exists():
        files.extend(sorted(real_v7.rglob("*.json")))
    src_dir = repo_root / "src"
    if src_dir.exists():
        for p in sorted(src_dir.rglob("*")):
            if not p.is_file() or p.suffix not in {".ts", ".css"}:
                continue
            norm = p.as_posix()
            if "/tests/" in norm or norm.endswith(".test.ts"):
                continue
            files.append(p)

    chars = extract_chars(files, strip_comments_exts={".ts", ".css", ".html"})
    chars |= set(SAFETY_CHARS) | set(SEAL_SVG_MAP.keys()) | set(PLAQUE_CHARS)
    return chars


def collect_kai_corpus(repo_root: Path = REPO_ROOT) -> set[str]:
    """Extract characters rendered in WudangKai (postcards, letters, wallpapers, quotes, summit verse)."""
    files: list[Path] = [
        repo_root / "index.html",
        repo_root / "public" / "data" / "wudang-figurines.json",
        repo_root / "src" / "packages" / "topography" / "lib" / "route.ts",
        repo_root / "src" / "packages" / "sanctuary" / "lib" / "recall" / "summit-ink.ts",
    ]
    for sub in ("src/packages/shichen", "src/packages/epilogue/lib"):
        d = repo_root / sub
        if d.exists():
            for p in sorted(d.rglob("*.ts")):
                norm = p.as_posix()
                if "/tests/" in norm or norm.endswith(".test.ts"):
                    continue
                files.append(p)

    chars = extract_chars(files, strip_comments_exts={".ts", ".html"})
    chars |= set(SAFETY_CHARS) | set(SEAL_SVG_MAP.keys())
    return chars


def filter_check_chars(chars: set[str]) -> set[str]:
    return {
        ch
        for ch in chars
        if (0x20 <= ord(ch) <= 0x7E)
        or (0x4E00 <= ord(ch) <= 0x9FFF)
        or (0x3400 <= ord(ch) <= 0x4DBF)
        or (ch in "·—–…「」『』《》（）【】、，。；：！？°′″×↗←→↑↓©™•‘’“”−⌘〇｜")
    }


def subset_to_woff2(
    src_path: Path,
    dst_path: Path,
    chars: Iterable[str],
    *,
    weight_range: tuple[float, float] | float | None = None,
    bake_tabular_lining: bool = False,
    layout_features: list[str] | None = None,
) -> tuple[int, int]:
    """Subset first (fast), then optionally pin/instance variable wght axis, and emit WOFF2."""
    font = TTFont(str(src_path))

    if bake_tabular_lining:
        digit_names = [
            ("0", "zero.tf"),
            ("1", "one.tf"),
            ("2", "two.tf"),
            ("3", "three.tf"),
            ("4", "four.tf"),
            ("5", "five.tf"),
            ("6", "six.tf"),
            ("7", "seven.tf"),
            ("8", "eight.tf"),
            ("9", "nine.tf"),
        ]
        glyph_set = set(font.getGlyphOrder())
        for table in font["cmap"].tables:
            if not table.isUnicode():
                continue
            for digit, tf_name in digit_names:
                if tf_name in glyph_set and ord(digit) in table.cmap:
                    table.cmap[ord(digit)] = tf_name

    cmap = font.getBestCmap() or {}
    unicodes = sorted({ord(ch) for ch in chars if ord(ch) in cmap})

    opts = Options()
    opts.layout_features = (
        layout_features if layout_features is not None else ["kern", "liga", "ccmp", "locl"]
    )
    opts.desubroutinize = False
    opts.hinting = False
    opts.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    opts.drop_tables += ["DSIG"]

    subsetter = Subsetter(options=opts)
    subsetter.populate(unicodes=unicodes)
    subsetter.subset(font)

    if weight_range is not None and "fvar" in font:
        font = instantiateVariableFont(font, {"wght": weight_range}, inplace=True)

    font.flavor = "woff2"
    dst_path.parent.mkdir(parents=True, exist_ok=True)
    font.save(str(dst_path))
    return len(unicodes), dst_path.stat().st_size


def build_seal_woff2(kaiyuan_root: Path, dst_path: Path) -> tuple[int, int]:
    """Compile WudangSeal (31 Small Seal characters) from Kaiyuan Small Seal SVGs into WOFF2."""
    glyphs_dir = kaiyuan_root / "glyphs"
    overrides_dir = kaiyuan_root / "data" / "overrides"
    upm, ascender, descender = 1000, 880, -120
    em_center_x = upm * 0.5
    em_center_y = (ascender + descender) * 0.5  # 380

    outlines: dict[str, RecordingPen] = {}
    cmap: dict[int, str] = {}
    order = [".notdef"]

    for ch, stem in SEAL_SVG_MAP.items():
        ovr = overrides_dir / f"{stem}.svg"
        svg_path = ovr if ovr.exists() else (glyphs_dir / f"{stem}.svg")
        if not svg_path.exists():
            raise FileNotFoundError(f"Missing Kaiyuan Seal SVG for '{ch}': {svg_path}")

        d_match = re.search(r'<path[^>]*\sd="([^"]*)"', svg_path.read_text(encoding="utf-8"))
        if not d_match:
            raise ValueError(f"No <path d=...> found in {svg_path}")

        raw_pen = RecordingPen()
        parse_path(d_match.group(1), TransformPen(raw_pen, (1, 0, 0, -1, 0, 0)))

        # Ensure TrueType clockwise outer contours
        area = AreaPen(None)
        raw_pen.replay(area)
        if area.value > 0:
            rev = RecordingPen()
            raw_pen.replay(ReverseContourPen(rev))
            raw_pen = rev

        # Optically center each seal glyph inside the 1000x1000 em square (82% span)
        bp = BoundsPen(None)
        raw_pen.replay(bp)
        if bp.bounds is not None:
            x0, y0, x1, y1 = bp.bounds
            gw = max(1.0, x1 - x0)
            gh = max(1.0, y1 - y0)
            target_box = 820.0
            scale = min(target_box / gw, target_box / gh, 1.05)
            cx = (x0 + x1) * 0.5
            cy = (y0 + y1) * 0.5
            dx = em_center_x - cx * scale
            dy = em_center_y - cy * scale
            centered = RecordingPen()
            raw_pen.replay(TransformPen(centered, (scale, 0, 0, scale, dx, dy)))
            raw_pen = centered

        gname = f"uni{ord(ch):04X}"
        outlines[gname] = raw_pen
        cmap[ord(ch)] = gname
        order.append(gname)

    fb = FontBuilder(upm, isTTF=True)
    fb.setupGlyphOrder(order)
    fb.setupCharacterMap(cmap)

    drawn = {}
    for gname in order:
        pen = TTGlyphPen(None)
        if gname != ".notdef":
            target = Cu2QuPen(pen, max_err=1.0, reverse_direction=False)
            outlines[gname].replay(target)
        drawn[gname] = pen.glyph()

    fb.setupGlyf(drawn)
    fb.setupHorizontalMetrics({gname: (upm, 0) for gname in order})
    fb.setupHorizontalHeader(ascent=ascender, descent=descender)
    fb.setupNameTable(
        {
            "copyright": "Copyright (c) 2026 Kaiyuan Small Seal Font Contributors (SIL OFL 1.1)",
            "familyName": "WudangSeal",
            "styleName": "Regular",
            "uniqueFontIdentifier": "1.000;NONE;WudangSeal-Regular",
            "fullName": "WudangSeal Regular",
            "version": "Version 1.000",
            "psName": "WudangSeal-Regular",
            "licenseDescription": "SIL Open Font License 1.1 (derived from Kaiyuan Small Seal)",
            "licenseInfoURL": "https://openfontlicense.org",
        }
    )
    fb.setupOS2(
        sTypoAscender=ascender,
        sTypoDescender=descender,
        usWinAscent=ascender,
        usWinDescent=-descender,
        sTypoLineGap=0,
        fsType=0,
        fsSelection=0x40 | 0x80,
        version=4,
        achVendID="NONE",
        ulCodePageRange1=(1 << 18) | (1 << 20),
    )
    fb.setupPost()

    buf = io.BytesIO()
    fb.save(buf)
    buf.seek(0)
    web_font = TTFont(buf)
    web_font.flavor = "woff2"
    dst_path.parent.mkdir(parents=True, exist_ok=True)
    web_font.save(str(dst_path))
    return len(cmap), dst_path.stat().st_size


def check_fonts(repo_root: Path = REPO_ROOT) -> int:
    """Verify every published WOFF2 exists and covers 100% of its required character set."""
    site_req = filter_check_chars(collect_site_corpus(repo_root))
    kai_req = filter_check_chars(collect_kai_corpus(repo_root))

    expectations: list[tuple[str, set[str]]] = [
        ("wudang-serif.woff2", site_req),
        ("wudang-sans.woff2", site_req),
        ("wudang-kai-regular.woff2", kai_req),
        ("wudang-kai-medium.woff2", kai_req),
        ("wudang-plaque.woff2", set(PLAQUE_CHARS)),
        ("wudang-seal.woff2", set(SEAL_SVG_MAP.keys())),
        ("wudang-display.woff2", set(DISPLAY_CHARS)),
    ]

    failures = 0
    total_bytes = 0
    for fname, req_chars in expectations:
        fpath = repo_root / "public" / "fonts" / fname
        if not fpath.exists():
            print(f"[FAIL] Missing font file: {fpath}", file=sys.stderr)
            failures += 1
            continue
        size = fpath.stat().st_size
        total_bytes += size
        ft = TTFont(str(fpath))
        cmap = ft.getBestCmap() or {}
        missing = sorted(ch for ch in req_chars if ord(ch) not in cmap)
        if missing:
            sample = "".join(missing[:40])
            print(
                f"[FAIL] {fname}: {len(missing)} missing glyph(s): {sample!r}",
                file=sys.stderr,
            )
            failures += 1
        else:
            axis_note = ""
            if "fvar" in ft:
                ax = ft["fvar"].axes[0]
                axis_note = f"  [{ax.axisTag}:{int(ax.minValue)}..{int(ax.maxValue)}]"
            print(f"[ OK ] {fname:28s}  {len(cmap):4d} glyphs  {size / 1024:6.1f} KB{axis_note}")

    print(f"Total font bundle size: {total_bytes / 1024:.1f} KB ({total_bytes / (1024 * 1024):.2f} MB)")
    return 1 if failures else 0


def build_fonts(sources_dir: Path, windows_fonts: Path) -> int:
    site_corpus = collect_site_corpus(REPO_ROOT)
    kai_corpus = collect_kai_corpus(REPO_ROOT)
    print(f"Collected {len(site_corpus)} site chars, {len(kai_corpus)} Kai chars (comments stripped).")

    serif_vf = windows_fonts / "NotoSerifSC-VF.ttf"
    sans_vf = windows_fonts / "NotoSansSC-VF.ttf"
    kai_reg = sources_dir / "LXGWWenKai-Regular.ttf"
    kai_med = sources_dir / "LXGWWenKai-Medium.ttf"
    plaque_ttf = sources_dir / "MaShanZheng-Regular.ttf"
    display_vf = sources_dir / "CormorantGaramond-VF.ttf"
    kaiyuan_dir = sources_dir / "kaiyuan-seal"

    for p in (serif_vf, sans_vf, kai_reg, kai_med, plaque_ttf, display_vf, kaiyuan_dir):
        if not p.exists():
            print(f"[ERROR] Missing source path: {p}", file=sys.stderr)
            return 1

    # Remove deprecated static / legacy font files before writing the unified SIL OFL 1.1 set
    legacy_files = [
        "wudang-serif-regular.woff2",
        "wudang-serif-medium.woff2",
        "wudang-serif-bold.woff2",
        "wudang-sans-regular.woff2",
        "wudang-sans-medium.woff2",
        "wudang-display-regular.woff2",
        "wudang-display-semibold.woff2",
        "wudang-kai.woff2",
        "ARPHICPL.txt",
    ]
    for lf in legacy_files:
        p = PUBLIC_FONTS / lf
        if p.exists():
            p.unlink()

    jobs = [
        ("wudang-serif.woff2", serif_vf, site_corpus, (400.0, 700.0), False, ["kern", "liga", "ccmp", "locl"]),
        ("wudang-sans.woff2", sans_vf, site_corpus, (400.0, 600.0), False, ["kern", "liga", "ccmp", "locl"]),
        ("wudang-kai-regular.woff2", kai_reg, kai_corpus, None, False, ["kern", "liga", "ccmp", "locl"]),
        ("wudang-kai-medium.woff2", kai_med, kai_corpus, None, False, ["kern", "liga", "ccmp", "locl"]),
        ("wudang-plaque.woff2", plaque_ttf, PLAQUE_CHARS, None, False, ["kern", "ccmp"]),
        ("wudang-display.woff2", display_vf, DISPLAY_CHARS, (400.0, 600.0), True, ["kern"]),
    ]

    for fname, src, chars, wrange, bake_tf, feats in jobs:
        dst = PUBLIC_FONTS / fname
        count, size = subset_to_woff2(
            src,
            dst,
            chars,
            weight_range=wrange,
            bake_tabular_lining=bake_tf,
            layout_features=feats,
        )
        print(f"Built {fname:28s}  {count:4d} glyphs  {size / 1024:6.1f} KB")

    seal_count, seal_size = build_seal_woff2(kaiyuan_dir, PUBLIC_FONTS / "wudang-seal.woff2")
    print(f"Built {'wudang-seal.woff2':28s}  {seal_count:4d} glyphs  {seal_size / 1024:6.1f} KB")

    print("\nRunning post-build glyph coverage check:")
    return check_fonts(REPO_ROOT)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build & verify self-hosted WOFF2 fonts.")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--check", action="store_true", help="Verify existing public/fonts/*.woff2 coverage")
    mode.add_argument("--build", action="store_true", help="Rebuild all public/fonts/*.woff2 from source fonts")
    parser.add_argument(
        "--sources",
        type=Path,
        help="Directory containing LXGWWenKai, MaShanZheng, CormorantGaramond, kaiyuan-seal",
    )
    parser.add_argument(
        "--windows-fonts",
        type=Path,
        default=Path(r"C:\Windows\Fonts"),
        help="Directory containing NotoSerifSC-VF.ttf and NotoSansSC-VF.ttf",
    )
    args = parser.parse_args(argv)

    if args.check:
        return check_fonts(REPO_ROOT)
    if not args.sources:
        parser.error("--sources is required with --build")
    return build_fonts(args.sources, args.windows_fonts)


if __name__ == "__main__":
    sys.exit(main())
