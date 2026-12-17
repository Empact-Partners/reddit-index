#!/usr/bin/env python3
"""Record methodology version 2.4.0 in public.methodology_params (append-only; 2.3.0's rows stay as they are).

Every 2.3.0 parameter is carried forward unchanged except the two below (decision 0047, 17 Dec 2026): both judges
move to newer releases, measured again on the stored calibration draw before the first label.

  ops/freeze_methodology_2_4_0.py --commit <sha>      # the commit that ships 2.4.0
  ops/freeze_methodology_2_4_0.py --check             # print what 2.4.0 holds
"""
from __future__ import annotations

import argparse
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "worker"))

VERSION, PREVIOUS = "2.4.0", "2.3.0"
CHANGES = {
    "sentiment_engine": ("jev_then_glm_5_4",
        "Jev (TypeSafe, jev-1.16.0) settles a mention when it is sure the word is the product and sure of the "
        "feeling; GLM-5.4 reads the rest with the 2.2 rubric word for word. Jev's thresholds were measured against "
        "GLM-5.4's own answers on 2,155 stored mentions: 96.1% agreement held out over twenty splits (lowest "
        "95.0%), 72.1% settled. On the same ordinary mentions the chain calls 17.7% positive and 13.4% negative, "
        "against 17.4% and 15.6% under 2.3.0; read by hand, the newer judges were right more often where they "
        "disagreed. Decision 0047."),
    "sentiment_model_version": (["jev-1.16.0-absa-1", "glm-5.4-absa-1"],
        "Labels written from 2026-12-18. Labels written under 2.3.0 keep jev-1.13.0-absa-1 and glm-5.3-absa-1 "  # models: keep (the 2.3.0 label versions)
        "and are not re-judged; the newest label per (mention, brand) is the one counted."),
}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--commit")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    import db
    with db.connect() as conn:
        conn.autocommit = True
        if a.check:
            for r in conn.execute("select key, value, git_commit from public.methodology_params "
                                  "where version = %s order by key", (VERSION,)).fetchall():
                print(r)
            return 0
        if not a.commit:
            print("--commit is required")
            return 2
        if conn.execute("select count(*) from public.methodology_params where version = %s", (VERSION,)).fetchone()[0]:
            print(f"{VERSION} is already recorded; versions are append-only")
            return 1
        with conn.transaction():
            n = conn.execute("""
                insert into public.methodology_params (version, scope, key, value, rationale, effective_from, git_commit, frozen_at)
                select %s, scope, key, value, rationale, now(), %s, now()
                  from public.methodology_params where version = %s and not (key = any(%s))""",
                (VERSION, a.commit, PREVIOUS, list(CHANGES))).rowcount
            for key, (value, why) in CHANGES.items():
                conn.execute("""
                    insert into public.methodology_params (version, scope, key, value, rationale, effective_from, git_commit, frozen_at)
                    values (%s, 'global', %s, %s::jsonb, %s, now(), %s, now())""",
                    (VERSION, key, json.dumps(value), why, a.commit))
        print(f"{VERSION} recorded: {n} parameters carried forward, {len(CHANGES)} changed, commit {a.commit[:12]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
