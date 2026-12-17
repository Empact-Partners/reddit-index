# 0047 — GLM-5.4 reads what Jev cannot settle (methodology 2.4.0)

Date: 2026-12-17. Status: **proposed, waiting for Vlad's go.** Nothing in this decision is live: the index still labels
with Jev 1.13.0 and GLM-5.3 under methodology 2.3.0. Prepared after Vlad's ruling of 17 Dec 2026 that the estate always
runs the newest model of each tier. The estate's sweep held this repo because the model is part of a published method.

## What changes

| | 2.3.0 (today) | 2.4.0 (proposed) |
|---|---|---|
| First reader | Jev 1.13.0 | Jev 1.13.0, unchanged |
| Second reader, for what Jev cannot settle | GLM-5.3 | GLM-5.4 |
| Label version on new labels | `glm-5.3-absa-1` | `glm-5.4-absa-1` |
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

Set `classify.glm_model` back to `glm-5.3`, restore the 2.3.0 thresholds file, deploy, and record 2.4.1 saying so.
Methodology versions are append-only.
