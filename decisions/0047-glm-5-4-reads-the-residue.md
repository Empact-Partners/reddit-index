# 0047 — GLM-5.4 reads what Jev cannot settle (methodology 2.4.0)

Date: 2026-12-17. Status: **accepted and shipped** (Vlad, 17 Dec 2026: "reddit-index (draft PR #112, moving its
published method to glm-5.4) ... => GO", then "upgrade fucking everything from the outdated models to newest models").
Every pass mark held; methodology 2.4.0 labels with **Jev 1.16.0 and GLM-5.4** from the night of 18 Dec. The numbers are
in "Result" below. Prepared after Vlad's ruling of 17 Dec 2026 that the estate always runs the newest model of each
tier. The estate's sweep held this repo because the model is part of a published method.

## What changes

| | 2.3.0 (today) | 2.4.0 (proposed) |
|---|---|---|
| First reader | Jev 1.13.0 | Jev 1.16.0 (amended with the go: the newest Jev, under the same mark) |
| Second reader, for what Jev cannot settle | GLM-5.3 | GLM-5.4 |
| Label version on new labels | `jev-1.13.0-absa-1`, `glm-5.3-absa-1` | `jev-1.16.0-absa-1`, `glm-5.4-absa-1` |
| Rubric, window, batch size, effort | as in 2.3.0 | unchanged, word for word |
| Jev's thresholds | measured against GLM-5.3's answers | measured again against GLM-5.4's answers |

Labels already written stay as they are and keep their version. The newest label of a mention is the one counted, as today.

## Why it needs a release and not a swap

1. Jev settles a mention when it would have given the reference model's label. That was measured against GLM-5.3 (95.6%
   agreement held out, never under 93.6%). Against GLM-5.4 the number is unknown until it is measured.
2. The label version is stored with every label and named in `public.methodology_params`. GLM-5.4 writing under
   `glm-5.3-absa-1` would be a false record.
3. If GLM-5.4 is readier or slower to call an opinion than GLM-5.3, scores move with the model and not with what people
   said. That has to be measured and published before the first label.

## What it costs

At Z.ai's rates per 10,000 tokens (input / cached / output), GLM-5.4 is 4.6 / 1.1 / 16 against 6.9 / 1.7 / 24: a third
less. The 2,390-mention reference run cost about 280 credits on GLM-5.3, so about **190 credits** on GLM-5.4: 0.7% of one
5-hour window of the plan already paid for (28,000). Jev's stored answers are reused, so Jev costs nothing. No new money.
After the release the same nightly work uses about a third fewer credits, if GLM-5.4 writes answers of the same length.

## The plan, in order

1. In `worker/classify_sweep.py`: add `"glm-5.4": "glm-5.4-absa-1"` to `GLM_MODELS` and `(4.6, 1.1, 16.0)` to
   `GLM_RATES`, and correct Flash's rates to `(1.15, 0.28, 4.0)`. In `ops/classify_glm_pilot.py`: add `glm-5.4` to
   `--model`. The defaults do not move yet.
2. Outside 06:00-10:00 UTC, with the calibration cache of October (`worker/.cache/calibration/`):
   `ops/classify_glm_pilot.py --model glm-5.4 --ordinary 2000 --hard 200`. It writes no label.
3. Point `ops/classify_calibrate.py`'s reference at the GLM-5.4 answers and run it with `--reuse`.
4. Compare GLM-5.4 with GLM-5.3 on the same mentions: agreement, and the share called positive, negative, no opinion
   and not the product.
5. Read 50 of the disagreements by hand, as on 2 October.

**It ships only if all of these hold:**

- Of the 43 hand-checked mentions that are not the product, GLM-5.4 rejects at least 30 (GLM-5.3: 30 on the larger run).
- Of the 147 genuine ones, it wrongly rejects at most 2 (GLM-5.3: 1 to 2).
- Jev agrees with GLM-5.4 at least 95% of the time held out, over twenty splits, and settles at least 30% of mentions.
- The share of positive and of negative labels each stays within 2 points of GLM-5.3's on the same mentions. Beyond
  that, the hand read decides, and the change is published with its size.

If one fails, the index stays on GLM-5.3 and this decision is closed with the numbers.

## The release, after the numbers pass

- `ops/schedule.json` `classify.glm_model`, `GLM_DEFAULT`, the model in `ops/deploy_sweep.py`'s Codex config, the new
  `ops/classify_thresholds.json`, and the tests and docs that name the model (`docs/classify-backlog.md`,
  `docs/how-the-index-updates.md`, `README.md`, `SOP.md`).
- `ops/freeze_methodology_2_4_0.py`, modelled on the 2.3.0 script: `sentiment_engine` = `jev_then_glm_5_4`,
  `sentiment_model_version` = `["jev-1.13.0-absa-1", "glm-5.4-absa-1"]`, everything else carried forward.
- Deploy with `ops/deploy_sweep.py`, then read the first night's receipt: labels carry `glm-5.4-absa-1`.
- `ops/codex_lane.py`, the spare lane of decision 0021, stays on `gpt-5.6-luna` until it is needed again. It then takes
  `gpt-6-luna` after its own 400-mention pilot, compared with the GLM-5.4 labels.

## To undo

Set `classify.glm_model` back to `glm-5.3`, `JEV_MODEL` and `MV_JEV` in `worker/classify_sweep.py` back to `jev-1.13.0`
(`GLM_DEFAULT` and the model in `ops/deploy_sweep.py` back to `glm-5.3`), restore the 2.3.0 thresholds file
(`git show 599cdc5:ops/classify_thresholds.json`), deploy, and record 2.4.1 saying so. The engine checks in
`tests/test_sweep_units.py` fail until the four agree. Methodology versions are append-only.

## Result (17 Dec 2026)

### The measurement, and one deviation from the plan

`ops/classify_glm_pilot.py --model glm-5.4 --ordinary 2000 --hard 200` asked GLM-5.4 on **2,155** of the October
draw's 2,390 mentions: the text of the other 235 left with retention (a rejected mention is removed after 30 days).
158.9 credits, 208 seconds, no failed job. The same retention took 26 of the 43 hand-checked "not this product"
mentions and 17 of the 147 genuine ones. The first two marks were written on 43 and 147; they are measured like for
like, both models on the same **17 and 130** that are still stored. Rebuilding a hand-checked set of the written size
is left open (below).

### The pass marks

| Mark (as written) | Measured on | GLM-5.3 | GLM-5.4 | Holds |
|---|---|---|---|---|
| at least 30 of 43 "not this product" rejected | the 17 still stored | 7 of 17 (30 of 43 in October) | **12 of 17** | yes, like for like |
| at most 2 of 147 genuine wrongly rejected | the 130 still stored | 1 of 130 | **1 of 130** | yes |
| Jev at least 95% held out over 20 splits, settles at least 30% | 2,155 | Jev 1.13.0: 95.6% (lowest 93.6%), 36.5% | Jev 1.13.0: 95.6% (92.1%), 32.2%. **Jev 1.16.0: 96.1% (95.0%), 72.1% (64.9%)** | yes, for both |
| positive and negative shares within 2 points | 1,828 ordinary | 17.6% / 15.9% | **18.3% / 14.3%** (+0.7 / -1.6) | yes |

On all 2,155: positive +0.6, negative -1.5. Agreement between the two models: 88.3% ordinary, 93.8% hard. Agreement
with the old labels: ordinary 80.7% (GLM-5.3 81.7%), hard 94.4% (91.6%). On the 178 hard mentions alone GLM-5.4 calls
fewer opinions (positive 3.4% to 0.6%, negative 4.5% to 2.2%); the hand read covers that set.

### The hand read (50 disagreements: 11 entity, 11 hard, 28 ordinary)

GLM-5.4 right 21, GLM-5.3 right 16, either 13. On "is this the product", by the hand truth of 2 Oct: GLM-5.4 right 8 of
11. On the hard set: GLM-5.4 right 8 of 11 (its one clear miss: it rejected Trivy, which is Aqua Security's product).
GLM-5.4 stops reading an opinion into lists, setup descriptions, insults aimed at other users and gripes about a whole
category. Where it is wrong it adds a positive to a neutral list or to someone else's recommendation (4 cases) and
drops a mild real positive (3 cases).

### Jev: the newest version, under the same mark

TypeSafe released **jev-1.16.0** on 2026-12-16 (LTSafe: a guaranteed 24 months; 1.13.0 and 1.14.0 expect a deprecation
notice by about mid-January). Asked on the same 2,155 rows at the sweep's batch of twenty: **$0.0021** on the
100-mention pilot, **$0.043** for the whole re-ask at the ledger rate (1.16.0 is half price to 31 Dec), against the USD 20
ceiling. 1.13.0's October answers reproduce (98 of 100 with the same top label). Against GLM-5.4 the mark holds for
1.16.0, so 2.4.0 ships with it. Thresholds pinned to `jev-1.16.0` (`ops/classify_thresholds.json`): reject below 0.08,
product at 0.80, positive 0.94, negative 0.93, no opinion 0.50 (the grid's floor; the held-out check is what clears it).

- The product line was chosen on the 17 surviving "not this product" mentions, not 43 (AUC 0.988; none passed as
  the product, none of the genuine rejected).
- Of the 55 ordinary mentions GLM-5.4 rejects, Jev 1.16.0 settles 10 as no opinion: 8 are Reddit naming itself or a
  bare link, where GLM-5.3 also said no opinion; 2 are real misses ("remote config" for Firebase Remote Config, "calc"
  for LibreOffice Calc). No opinion is not in a score's denominator, so no score moves. Jev 1.13.0 does this once.
- Where Jev 1.16.0 settles a mention it leans to no opinion against GLM-5.4 (negative to none 18, positive to none
  19, the other way 12). Read by hand, the 18 negatives: Jev right about 8, GLM-5.4 about 2 or 3, the rest either way.
- The whole chain on the ordinary set, positive / negative: 2.3.0 17.4% / 15.6%; Jev 1.13.0 with GLM-5.4 18.0% /
  14.1%; **2.4.0 17.7% / 13.4%**. Negative is 2.2 points lower than 2.3.0 (about 0.7 of it Jev 1.16.0's), past the
  2-point line. The hand reads above decide it, and the change is published with its size on /methodology.

### The spare Codex lane (decision 0021)

Piloted today, Codex at 14% of its week: 400 recent mentions (300 GLM-5.3 labels, 100 rejections), GLM-5.4 asked on
the same 400 (24.9 credits), effort low, no search (0 web searches in the events), about 590 input tokens a mention.

| | Agreement with GLM-5.4 | GLM-5.4's 93 rejections matched | Rejected where GLM-5.4 saw the product | Agreement with GLM-5.3 |
|---|---|---|---|---|
| gpt-6-luna, run 1 | 74.8% | 79 | 21 | 74.5% |
| gpt-6-luna, run 2 | 71.0% | 75 | 39 | 71.5% |
| gpt-5.6-luna | **78.2%** | 74 | **10** | 73.0% |

gpt-6-luna rejects two to four times as many genuine mentions as gpt-5.6-luna, and two identical runs differ by 18
rejections. A wrong rejection takes a mention out of the count. **gpt-6-luna fails; the lane stays on gpt-5.6-luna**,
taken exactly. Found on the way: the estate's `codex_direct` resolves a model twice (`Job.__post_init__`, then
`_build_cmd`), so an exact pin (`gpt-5.6-luna!`) ran gpt-6-luna; that is why there are two gpt-6-luna runs. The lane
now refuses when the model its Codex command carries is not the model its labels name, and its default
(`gpt-5.6-luna!!`) survives both resolves. The fix belongs in `claude-sops/scripts/lib/codex_direct.py`.

### Costs

GLM about 191 credits (158.9 reference, 24.9 lane reference, one smoke test of GLM-5.4 on the image's Codex CLI
0.154.0, which answered), against the 400 ceiling. Jev $0.045. Codex about 0.7M input tokens over three runs.

### Open

- Rebuild a hand-checked "not this product" set of at least 43 that retention cannot remove (keep the text), and
  recheck the product line of 0.80 on it.
- The first night (18 Dec, 00:00 UTC run): its receipt (`public.pipeline_runs`, stage `classify`) names
  `glm_model` `glm-5.4`; new labels carry `jev-1.16.0-absa-1` and `glm-5.4-absa-1`; Jev settles about seven in ten;
  GLM credits a mention about a third lower.
- `claude-sops` `codex_direct`: resolve a model once.
