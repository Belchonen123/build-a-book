import os, sys

FILES = [
    "app/components/VoiceMicButton.tsx",
    "app/dashboard/book/[id]/KdpReadyPanel.tsx",
    "app/dashboard/series/[id]/SeriesCharacters.tsx",
    "convex/imageGen.ts",
    "convex/pdf.ts",
]

REPS = [
    ("â€”", "-"),
    ("â€“", "-"),
    ("â€¦", "..."),
    ("â€™", "'"),
    ("â€˜", "'"),
    ("â€œ", '"'),
    ("â€", '"'),
    ("â€", '"'),
    ("Ã—", "x"),
    ("â†’", "->"),
    ("â†‘", "<-"),
]

for f in FILES:
    if not os.path.exists(f):
        print("missing", f); continue
    with open(f, "r", encoding="utf-8") as fh:
        txt = fh.read()
    before = txt
    for k, v in REPS:
        txt = txt.replace(k, v)
    if txt != before:
        with open(f, "w", encoding="utf-8", newline="") as fh:
            fh.write(txt)
        print("fixed", f)
    else:
        print("nochange", f)
