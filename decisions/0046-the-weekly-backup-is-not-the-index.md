# 0046 — The full backup's day comes from the counter, and the weekly backup is not judged by the index's line

Date: 2026-12-16. Status: accepted. Decided by Claude on Vlad Shvets's instruction ("I wanted to continue collecting
data ... run a deep audit of the Reddit index and fix whatever needs to be fixed"), after the egress watchdog's DM of
16 Dec ("The reddit-index database is sending out 3.3 GB a day"). Amends decision 0035 (the line follows the
watchdog's day) and settles open item 4 of decision 0038 (the weekly full-backup day).

## What happened

The watchdog's day of 15 Dec (07:00 to 07:00 UTC) read 3.30 GB on the node counter, against a 14-day median of 1.06.
It was not a read path. 2,981 MB of it left the node in 183 seconds, 11:13:49 to 11:16:52 UTC on 15 Dec: Supabase's
weekly full physical backup of a 7,973 MB database. The rest was the morning's passes (0.18 GB) and the night's
publish (0.25 GB).

The same DM came every Wednesday the backup was big enough: 4 Nov (2.38 GB), 11 Nov (2.56), 2 Dec (3.59), 9 Dec
(3.17), 16 Dec (3.30). The watchdog's absolute rule (2 GB a day) judges reddit-index because its median is under 2;
R-2026-11-27-5 meant to quiet "reddit-index's weekly job" and did not reach it.

The full backup, read from `public.egress_counter`:

| Tuesday | Full backup |
|---|---|
| 3 Nov | 1.36 GB (+0.47 in the reading before) |
| 10 Nov | 2.09 GB |
| 17 Nov | 2.34 GB |
| 24 Nov | 1.96 + 0.64 GB |
| 1 Dec | 2.78 GB |
| 8 Dec | 2.86 GB |
| 15 Dec | 2.98 GB |

It grows with the database, about 0.17 GB a week (the database grew from 3.7 GB on 16 Oct to 8.0 GB on 16 Dec; every
large table is live data, every large index is read, dead rows are under 14% everywhere).

## The two faults

1. **The schedule had the wrong weekday.** `backup.full_last` was 14 Oct, a Wednesday. From 3 Nov at the latest
   Supabase ran the full backup on Tuesdays. So every Tuesday the passes ran with nothing held, met a 3 GB backup at
   11:15 and stopped for the day (the run `fad8618b`, 15 Dec: "the database sent 3.08 GB"), and every Wednesday the
   ledger held 3.09 GB for a full backup that never came, so no pass ran before 14:00 UTC (16 Dec: "no pass ... -1.80
   GB of room", every tick from 07:03). `scripts/schedule_check.py` names this ("set full_last to ..."); it was not run.
2. **The backup alone is past the line.** With the weekday right, decision 0035 would hold max(1.4 GB, 0.37 x the
   database) = 2.95 GB on Tuesdays: no pass on Tuesday and no collection that night. The line was set to keep the
   watchdog quiet, and on that day it cannot: the backup by itself is over the watchdog's 2 GB.

What it cost: every week from Tuesday 11:16 to Wednesday 14:00 UTC (27 hours) collected nothing. Thursday to Monday
collect 42,000 to 54,000 mentions a day; Tuesdays 24,000 to 26,000.

## The decision

1. **The full backup's day is learned from the counter.** `meter.full_days_sql()` sums, per UTC day of the last 15,
   the bursts in the backup window (seen_after_utc to two hours past hold_until_utc, the test `meter.bursts()` uses);
   the newest day that sent at least half a full backup's estimate is the anchor (`meter.full_anchor`). `full_last`
   (now 2026-12-15) is only the fallback when the counter cannot be read. One query, at most 15 rows. If Supabase moves
   the day again, the ledger follows it a week later by itself.
2. **On a full day the backup is left out of what the line judges** (`backup.full_outside_line`). The index's own work
   keeps its 1.9 GB line every day of the week; Supabase's weekly copy of the database comes on top. Before the backup
   nothing is held for it, once seen it is taken out of the day's count, and a full day whose backup never comes leaves
   nothing outside the line after hold_until_utc. The receipt carries `backup_outside_gb`.
3. **The watchdog is told to expect it.** `SUPABASE_ALLOW` (command-center watchdog, the dated door of R-2026-10-29-1)
   names every Tuesday from 22 Dec 2026 to 30 Mar 2027 for reddit-index at 1.9 + the backup's projected size + 0.6 GB
   (5.7 GB on 22 Dec rising to 8.2 GB on 30 Mar). Every other day is judged as before. After 30 Mar the DM comes back
   on Wednesdays: the moment to look at the database's size again.

## What it costs

A Tuesday now reads about 1.9 + 3.0 = 4.9 GB instead of 3.3, about 1.6 GB a week more on the counter, roughly 7 GB a
month against an org already past its 250 GB allowance (an overage Vlad accepted on 25 Nov, about $0.09 a GB), so
about $0.60 a month. In return Tuesday afternoon, Tuesday night and Wednesday morning collect again.

Whether Supabase bills the backup's bytes at all is not visible through its API (no usage endpoint answers our token);
the counter carries them, and the watchdog reads the counter.

## To undo

Set `backup.full_outside_line` to false in `ops/schedule.json` and deploy (`ops/deploy_sweep.py`): the full day holds
its backup against the line again, on the day the counter shows. Remove the reddit-index Tuesdays from the watchdog's
`SUPABASE_ALLOW` and redeploy that service.
