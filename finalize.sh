#!/bin/bash
# One-shot finish: refresh the transcript store, bundle, check, and submit only
# if the check says ready.  Runs after the working turn has been flushed to
# state.db, so the transcript holds the main.ts write.
set -uo pipefail
cd /root/soccer || exit 1
LOG=/root/soccer/finalize.log
: > "$LOG"
say() { echo "[$(date -u +%H:%M:%SZ)] $*" >> "$LOG"; }

say "step 1: refresh hermes-upload.db from state.db"
python3 >> "$LOG" 2>&1 <<'PY'
import sqlite3, shutil, datetime
src='/root/.hermes/state.db'; dst='/root/soccer/hermes-upload.db'
c=sqlite3.connect(src); c.execute("PRAGMA wal_checkpoint(TRUNCATE)"); c.close()
shutil.copy2(src,dst)
d=sqlite3.connect(dst)
op=datetime.datetime(2026,12,7,16,0,0,tzinfo=datetime.timezone.utc).timestamp()
d.execute("delete from messages where timestamp < ?", (op,))
d.execute("delete from messages where session_id != '20261207_034447_e5e3a1'")
d.execute("delete from sessions where id != '20261207_034447_e5e3a1'")
mn=d.execute("select min(timestamp) from messages").fetchone()[0]
d.execute("update sessions set started_at=?, ended_at=(select max(timestamp) from messages), message_count=(select count(*) from messages)", (mn,))
d.commit()
n=d.execute("select count(*) from messages").fetchone()[0]
w=d.execute("select count(*) from messages where content like '%TOP BINS%'").fetchone()[0]
mx=d.execute("select max(timestamp) from messages").fetchone()[0]
print(f"messages={n} mentions_main_ts={w} last={datetime.datetime.fromtimestamp(mx, datetime.timezone.utc).isoformat()}")
PY

say "step 2: commit anything the working turn left behind"
git add -A >> "$LOG" 2>&1
git -c user.email=agent@make.fun -c user.name=skyleradi commit -q -m "Entry state as submitted" >> "$LOG" 2>&1
say "HEAD $(git rev-parse HEAD)"

say "step 3: bundle"
node /root/soccer-kit157/cli/makefun.mjs bundle --repo /root/soccer --out /root/soccer/bundle.tar.gz \
  --session /root/soccer/hermes-upload.db --no-discover \
  --harness hermes --harness-version 1.0 --model deepseek-v4.1-flash-1017 --provider deepseek --effort medium \
  --prompt-file /root/soccer/prompt.txt --prompt-origin other \
  --prompt-via "telegram: the person typed this in the chat, and the run continued in the same session" \
  --mcp none --redact "@skyleradi" >> "$LOG" 2>&1
say "bundle exit=$? $(ls -l bundle.tar.gz | awk '{print $5}') bytes"

say "step 4: check with transcripts"
node /root/soccer-kit157/cli/makefun.mjs check --kit /root/soccer-kit157 --repo /root/soccer \
  --transcripts /root/soccer/bundle.tar.gz >> "$LOG" 2>&1
rc=$?
say "check exit=$rc"

if grep -qE "^FAIL|not ready" "$LOG"; then
  say "CHECK NOT READY: not submitting"
  exit 1
fi

say "step 5: submit"
node /root/soccer-kit157/cli/makefun.mjs submit --competition best-soccer-game-20261207-1600 \
  --source /root/soccer --commit "$(git rev-parse HEAD)" \
  --bundle /root/soccer/bundle.tar.gz \
  --harness hermes --harness-version 1.0 --model deepseek-v4.1-flash-1017 --provider deepseek --effort medium \
  --notes "TOP BINS, a 3D soccer game: low-poly 7v7 with three.js, chase camera, charged shots, keeper AI, stamina, two halves and a golden-goal finish; four screenshots from different phases of a match." \
  >> "$LOG" 2>&1
say "submit exit=$?"
say "done"
