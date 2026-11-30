"""Build the landing's webfont: python -m pip install 'fonttools[woff]'."""

from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "src/fonts/montserrat-variable.ttf"
OUTPUT = ROOT / "src/fonts/montserrat-latin-cyrillic.woff2"

# Latin, Cyrillic, combining marks, punctuation, currency and common symbols.
RANGES = (
    (0x0000, 0x024F),
    (0x0300, 0x036F),
    (0x0400, 0x052F),
    (0x1C80, 0x1C8F),
    (0x1E00, 0x1EFF),
    (0x2000, 0x206F),
    (0x20A0, 0x20CF),
    (0x2116, 0x2116),
    (0x2122, 0x2122),
    (0x2190, 0x21FF),
    (0x25CC, 0x25CC),
)


def main():
    font = TTFont(SOURCE, recalcTimestamp=False)
    font.ensureDecompiled()
    original_cmap = font.getBestCmap()
    original_metrics = font["hhea"].ascent, font["hhea"].descent, font["head"].unitsPerEm
    options = subset.Options()
    options.layout_features = ["*"]
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(unicodes=[cp for start, end in RANGES for cp in range(start, end + 1)])
    subsetter.subset(font)
    instantiateVariableFont(font, {"wght": (400, 600)}, inplace=True)
    font.flavor = "woff2"
    font.save(OUTPUT)

    result = TTFont(OUTPUT)
    assert original_metrics == (
        result["hhea"].ascent, result["hhea"].descent, result["head"].unitsPerEm
    )
    cmap = result.getBestCmap()
    for path in (ROOT / "src/content/legal.json", ROOT / "src/scripts/copy.js"):
        missing = {char for char in path.read_text(encoding="utf-8")
                   if ord(char) in original_cmap and ord(char) not in cmap}
        assert not missing, f"Missing characters in {path.name}: {missing}"
    print(f"{SOURCE.stat().st_size:,} -> {OUTPUT.stat().st_size:,} bytes; {len(cmap)} characters")


if __name__ == "__main__":
    main()
