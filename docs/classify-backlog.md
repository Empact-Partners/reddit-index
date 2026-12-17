# Classifying mentions: who judges, how it was measured, what it costs

Written 2026-10-02. Code: `worker/classify_sweep.py` (the stage), `ops/classify_backlog.py` (the one-time
backlog), `ops/classify_calibrate.py` and `ops/classify_glm_pilot.py` (the measurements),
`worker/resolve.py: address_names_product` and `ops/reject_parent_addresses.py` (the address rule).

## Why it had to be rebuilt

Nothing classified a mention after 25 August 2026. The old lane ran on DeepSeek, whose key died with the laptop
in August and whose provider the estate has retired. By 2 October, 959,245 of 1,437,879 stored mentions had no
label, and the old classifier's "not this product" verdicts had only ever been kept in a file on that laptop.

## Who judges now

1. **A rule, before any model.** A mention that is only a link to a parent company's web address (github.com
   filed under GitHub Actions, google.com under Google Sheets, apple.com under Keynote) is "not this product".
   171,263 stored mentions were recorded that way on 2 October; 1,010 more on the same addresses also name the
   product in their text and go to the judges. The resolver no longer creates such mentions. Undo: delete the
   rows with `model_version = 'rule-parent-address-1'` from `public.mention_rejections`.
2. **Jev** (TypeSafe, pinned `jev-1.16.0` since methodology 2.4.0; `jev-1.13.0` before) answers two separate
   questions for every mention, twenty to a request: is the marked word this product, and how does the author feel
   about it. It settles a mention only when both answers clear thresholds measured on a dev split (below).
3. **GLM-5.4** (since 2.4.0; GLM-5.3 before) judges everything else, with the old rubric word for word, a hundred
   mentions a job, through the official Codex CLI, never in Z.ai's peak hours (06:00 to 10:00 UTC).
4. **Neither** answered: the mention stays in `public.classify_queue`, counted on the receipt as not checked,
   asked again next run (up to five times). It is never scored as anything.

## How the judges were measured (2 October, all numbers on stored mentions)

| Set | What it is |
|---|---|
| ordinary | 5,000 mentions already labelled by the old engines, drawn at random |
| hard | 1,000 of the 2,837 mentions the old engines disagreed on and re-judged |
| entity | the 190 mentions read by hand for the investigation; 43 are not about their brand |

**The old labels are not a gold standard.** On 350 mentions, both GLM models called about 40 to 50% of the old
positive and negative labels "no opinion". Read by hand, 53 of those cases: GLM was right about 15 times, the old
label about 6, the rest could go either way. The old engines gave opinions to mentions that held none.

**Flash or full GLM-5.3.** Same 350 mentions, same rubric:

| | GLM-5.3-Flash | GLM-5.3 |
|---|---|---|
| known "not this product", rejected | 37 of 43 | 34 of 43 (30 of 43 on the larger run) |
| genuine products wrongly rejected | 1 of 147 | 2 of 147 (1 of 147 on the larger run) |
| real opinions kept, read by hand | missed Cloudflare "great for DNS", a Wix price complaint, "that's Reddit" | kept them |
| credits per mention, off-peak | about 0.07 | about 0.12 |

GLM-5.3 judges. On 2,390 mentions it agreed with the old labels 81.5% of the time (91.5% on the hard set).

**Jev is calibrated against GLM-5.3's answers**, so a mention Jev settles gets the label GLM-5.3 would have
given it. Thresholds chosen for 96% agreement on the full set, then checked held out (chosen on one half, scored
on the other, twenty random splits, `report.held_out` in the thresholds file): Jev settles 36.5% of mentions on
average (never less than 32.7%) at 95.6% agreement with GLM-5.3 (never less than 93.6%); on the full set it agrees
with the old labels 88.9% of the time, more than GLM-5.3's own 81.5%. (The first held-out run, which reshuffled one
list across the twenty splits instead of drawing each split fresh, measured 95.9%; that figure is in the 2.3.0
methodology parameters, which are append-only. Both runs pick the same thresholds.) Pinned for 2.3.0 in
`ops/classify_thresholds.json`: product at 0.90 (lets 1 of the 43 hand-checked non-product mentions through),
positive 0.76, negative 0.81, no opinion 0.77, reject below 0.20 (0.4% of ordinary mentions).

Measured cost of the measurements: Jev $0.13; GLM about 330 credits.

## Methodology 2.4.0: GLM-5.4 and Jev 1.16.0 (17 December, decision 0047)

The same stored draw, asked again: GLM-5.4 on the 2,155 mentions whose text is still stored (2,390 in October; the
rest left with retention), Jev 1.16.0 on the same rows. Rubric, window, batch and effort unchanged.

| | GLM-5.3 | GLM-5.4 |
|---|---|---|
| hand-checked "not this product" still stored, rejected | 7 of 17 | 12 of 17 |
| hand-checked genuine still stored, wrongly rejected | 1 of 130 | 1 of 130 |
| ordinary mentions called positive / negative | 17.6% / 15.9% | 18.3% / 14.3% |
| agreement with the old labels, ordinary / hard | 81.7% / 91.6% | 80.7% / 94.4% |

The two agree on 88.3% of ordinary mentions. Of 50 disagreements read by hand, GLM-5.4 was right 21 times, GLM-5.3
16, either 13: GLM-5.4 drops opinions from lists, setups and gripes about a whole category, and is more often right
that a word is not the product (8 of the 11 entity cases).

| First reader, against GLM-5.4 (held out, twenty splits) | agreement (lowest split) | settled (lowest split) |
|---|---|---|
| Jev 1.13.0 | 95.6% (92.1%) | 32.2% (27.0%) |
| **Jev 1.16.0** | **96.1% (95.0%)** | **72.1% (64.9%)** |

Pinned in `ops/classify_thresholds.json` for `jev-1.16.0`: product at 0.80, positive 0.94, negative 0.93, no opinion
0.50, reject below 0.08. The product line was set on the 17 hand-checked non-product mentions that are still
stored, not 43: rebuild that set before the next calibration. Whole chain on the ordinary set, positive / negative:
2.3.0 17.4% / 15.6%, 2.4.0 17.7% / 13.4%. Jev 1.16.0 calls 10 mentions neutral that GLM-5.4 rejects; neutral is not
in a score's denominator. Cost of the measurements: GLM about 159 credits, Jev $0.05.

## Budgets for the one-time backlog (declared before the first job)

| | Ceiling | Why |
|---|---|---|
| GLM-5.3 | 60,000 credits in total (43% of one week's plan), at most 20,000 a run, 8 jobs in flight, never 06:00-10:00 UTC | about 794,000 queued after the address rule, 64% to GLM at about 0.12 credits each is about 59,000 |
| Jev | $60 in total | about $16 projected |
| Database egress | 1.5 GB in total, at most 0.5 GB a UTC day (the text read plus the write-ahead log) | about 1.6 KB read per mention |

The runner reads what earlier runs spent from `public.pipeline_runs` (stage `classify-backlog`) and stops at
whichever ceiling comes first. It shares the daily sweep's lock, so the two never overlap.

## The daily stage

`ops/schedule.json` → `classify`: GLM-5.4 since 2.4.0 (GLM-5.3 before), at most 8,000 credits and $3 of Jev a run,
60,000 mentions (the caps and their reason are in the file). A normal day of about 18,000 new mentions projected to about 1,350 credits and $0.40 on 2.3.0; on
2.4.0 Jev settles about twice as many and GLM-5.4 costs a third less a token.

## Known limit

Mentions labelled before 25 August carry the old engines' labels, which give more opinions than GLM-5.3 does.
Labels written under 2.3.0 keep their versions (`jev-1.13.0-absa-1`, `glm-5.3-absa-1`) and are not re-judged.
Pages mix the two until the old labels are re-judged (about 481,000 mentions, about 36,000 credits at the same
mix): an open item, not part of the backlog budget above.

## Budget raised, 5 October 2026

Vlad, 2026-10-05: "move on with the data collection." The egress budget declared on 2 October (1.5 GB in all,
0.5 GB a day) had 0.4 GB left with 464,185 mentions still queued, and the daytime run of 5 October measured 8.7 KB
a mention in newest-first order (the queue now runs in brand order to cut that). New ceilings: **4.0 GB in all,
1.0 GB a day**, and above both the one daily total for every index job together, 2 GB (`ops/day_egress.py`), which
is under the egress watchdog's alert line. GLM (60,000 credits in all, 18,060 spent) and Jev ($60, $5.11 spent)
are unchanged.

## Brand order, measured (5 October 2026, run 430bbc50)

71,784 results (66,273 labelled, 5,511 "not this product") for 0.2278 GB on the node counter: **3.2 KB a mention**,
against 8.7 KB the same morning in newest-first order. Every label still inserts into two large indexes and
deletes from the queue's, but in brand order two of the three are touched in adjacent pages, so far fewer whole
pages ship after each checkpoint. At this cost the 448,185 still queued need about 1.4 GB.
