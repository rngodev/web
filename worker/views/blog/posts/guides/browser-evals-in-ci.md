[Takeoff](https://github.com/rngodev/takeoff) is a small app I use to show how I evaluate code with rngo instead of reading it. Every pull request gets its own preview, and on every push, `rngo eval` seeds that preview's database and drives its UI in a headless browser: every page and every link. If anything breaks, the PR's check fails and says where.

This is how it's set up. The run it describes is [this one](https://github.com/rngodev/takeoff/actions/runs/47472834868), on [takeoff#12](https://github.com/rngodev/takeoff/pull/12), the PR that added the browser effects.

## The app

Takeoff is a React SPA with a Hono API, served by one Cloudflare Worker, with data in Neon Postgres. Its UI has three pages:

- `/`: every take, a pundit chip for each pundit, and stats.
- `/takes/:slug`: one take, a back link and a chip for its pundit, and the pundit's other takes.
- `/pundits/:slug`: one pundit and their takes.

Plus a header on every page with a logo, two nav links and a mobile menu.

## The preview

The `PR preview` workflow runs on every push to a PR (`opened`, `reopened`, `synchronize`). Its `deploy` job:

1. Creates a Neon branch for the PR, `preview/pr-<number>` (or reuses it on later pushes).
2. Resets that branch to its parent on every push after the first. The spec seeds with a fixed seed, so a second eval on the same data would collide with the first one's rows.
3. Runs the migrations, builds the app, and deploys a Worker named `takeoff-pr-<number>` at `pr-<number>-preview.takeoff.social`, with the branch's connection string as a secret.
4. Smoke-tests `/api/takes` until the new hostname answers.

Then the `simulate` job runs the eval against it, and a `cleanup` job deletes the Worker and the branch when the PR closes.

## The spec

Takeoff's `.rngo/spec.yml` has two prototypes:

```yaml
key: takeoff
seed: 1
prototypes:
  backfill:
    start: now - days(31)
    end: now
    channel: db
    scenarios:
      ci:
        start: now - days(5)
  realtime:
    start: now
    end: now + minutes(3)
    channel: browser
```

- `backfill` effects (`users.create`, `pundits.create`, `takes.create`, `positions.create`, `resolutions.create` and the rest) write rows through the `db` channel. The `ci` scenario cuts the backfill from 31 days to 5, which is still over 52,000 rows: about 3,500 takes and 50 pundits among them.
- `realtime` effects hit the app once the data is in, through the `browser` channel. Before this change, they called the API with `curl` through an `api` channel. Every page loads its data through that same API, so once the browser effects were in, the API effects went.

The `db` channel is a [`batch`](/docs/spec/channel/batch) channel. It writes each table's rows to a CSV file and loads it with `\copy`, which is what makes that many rows quick enough for CI:

```yaml
type: batch
split: effect
command: psql -X -q -v ON_ERROR_STOP=1 "$DATABASE_URL" -c "\copy $RNGO_BATCH_TABLE ($RNGO_BATCH_COLUMNS) FROM '$RNGO_BATCH_FILE' WITH (FORMAT csv)"
format:
  type: csv
```

A partial batch is flushed before an input goes to another channel, so every row is loaded before the first browser action.

## The browser channel

The new `browser` channel is an `exec` channel: rngo runs one shell command per input. Each input is a browser action, a list of steps, and the command hands it to a script:

```yaml
# Each input is one browser action: a list of steps that scripts/browse.mjs
# runs in Lightpanda against API_BASE_URL. The action goes in on stdin through
# a quoted heredoc, so no generated text needs shell quoting.
format:
  type: template
  template: |
    node scripts/browse.mjs <<'RNGO_ACTION'
    {{json data}}
    RNGO_ACTION
type: exec
```

The heredoc matters: take headlines and pundit names are generated text, and passing them as a quoted argument would break on the first apostrophe.

`scripts/browse.mjs` connects to [Lightpanda](https://github.com/lightpanda-io/browser), a headless browser built for automation, over the Chrome DevTools Protocol with `puppeteer-core`, and runs the steps:

```js
//   { "goto": "/takes/abc" }                    open a path
//   { "see": "h1", "text": "All rookies ..." }  wait for an element (containing text)
//   { "click": "header nav a", "text": "Takes" } click an element (containing text)
//   { "path": "/" }                             wait for the URL path
//   { "pathStartsWith": "/takes/" }             wait for a URL path with this prefix
//   { "count": "tbody tr" }                     print how many elements match
```

It exits non-zero when a step fails, the page throws, the console logs an error, a request fails, or a response has an error status (unless the action allows it, as the not-found pages do). It prints each step it passed to stdout and each problem to stderr.

That's all rngo needs. The `exec` channel records stdout lines as `info` outputs and stderr lines as `error` outputs, both tied to the input, plus an error when the command exits non-zero. So every failure in the log knows which action, which page and why.

## One effect per action

There are 16 `browser.*` effects, one for each thing a user can do:

| Page   | Effects                                                                                         |
| ------ | ----------------------------------------------------------------------------------------------- |
| Home   | `browser.home.visit`, `.pundit-chip.click`, `.take-link.click`, `.pundit-link.click`            |
| Take   | `browser.take.visit`, `.back-link.click`, `.pundit-chip.click`, `.more-takes.click`, `.missing` |
| Pundit | `browser.pundit.visit`, `.back-link.click`, `.take-link.click`, `.missing`                      |
| Header | `browser.header.logo.click`, `.nav.click`, `.menu.click`                                        |

They use the seeded data instead of hardcoded slugs. A `reference` generator picks a row that a `backfill` effect wrote, so the browser opens pages that exist in this preview's database and checks for the text that was seeded:

```yaml
# Each visit takes a take that hasn't been visited yet (cursor: unique), so a
# run opens a sample of distinct take pages. The browser-sampled-takes signal
# checks the sample is big enough.
prototype: realtime
channel: browser
trigger: hz(12, minute)
generator:
  type: function
  expression: >-
    {'steps': [
      {'goto': '/takes/' + take.slug},
      {'see': 'h1', 'text': take.headline}
    ]}
  variables:
    take:
      type: reference
      effect: takes.create
      cursor: unique
```

`cursor: unique` hands out each take once, so the visits are a sample of distinct pages instead of the same few pages over and over. `browser.pundit.visit` does the same for pundits. Opening all 3,500 takes isn't the point: a sample of a few dozen exercises the page with varied data (long and short headlines, takes with and without sources, pundits with and without descriptions), and the home page check below covers the rest.

Clicks work the same way. The mobile menu effect opens a take, opens the menu, and follows one of its links:

```yaml
# The mobile menu: open it, then follow one of its links.
prototype: realtime
channel: browser
trigger: hz(2, minute)
generator:
  type: function
  expression: >-
    {'steps': [
      {'goto': '/takes/' + take.slug},
      {'see': 'h1', 'text': take.headline},
      {'click': 'header button[aria-label="Toggle menu"]'},
      {'click': 'header > div.border-t a', 'text': link},
      {'path': '/'},
      {'see': 'h1', 'text': 'accountability'}
    ]}
  variables:
    take:
      type: reference
      effect: takes.create
    link:
      type: select
      options:
        - generator: { type: constant, value: Takes }
        - generator: { type: constant, value: Pundits }
```

## Signals: what fails the check

Signals are SQL queries over the run's log, checked once the simulation ends. `rngo eval` exits non-zero if any fails, which fails the job. There are five, all for the browser.

No action failed:

```yaml
type: sql
query: >
  select count(*) from outputs
  where channel = 'browser' and level = 'error';
expect: result == 0
```

Every action succeeded at least once, so a broken rate or a skipped effect can't hide a page:

```yaml
type: sql
query: >
  select count(distinct i.effect) from inputs i
  where i.effect like 'browser.%'
  and exists (
    select 1 from outputs o where o.input_id = i.id and o.channel = 'browser'
  )
  and not exists (
    select 1 from outputs o
    where o.input_id = i.id and o.channel = 'browser' and o.level = 'error'
  );
expect: result == 16
```

The home page lists every seeded take. `browser.home.visit` ends with a `count: tbody tr` step, and the signal compares the count it printed with the number of `takes.create` inputs:

```yaml
type: sql
query: >
  select case when count(*) = 0 then -1 else sum(
    cast(substr(o.data, length('count tbody tr: ') + 1) as integer)
      != (select count(*) from inputs where effect = 'takes.create')
  ) end
  from outputs o
  join inputs i on i.id = o.input_id
  where i.effect = 'browser.home.visit'
  and o.data like 'count tbody tr: %';
expect: result == 0
```

And the samples are big enough. `browser-sampled-takes` counts the distinct take pages that opened without an error, and `browser-sampled-pundits` does the same for pundits with a lower bar:

```yaml
type: sql
query: >
  select count(distinct i.data ->> '$.steps[0].goto') from inputs i
  where i.effect = 'browser.take.visit'
  and not exists (
    select 1 from outputs o
    where o.input_id = i.id and o.channel = 'browser' and o.level = 'error'
  );
expect: result >= 25
```

## Running it in CI

The `simulate` job installs rngo from its GitHub release, installs the app's dev dependencies (for `puppeteer-core`), and starts Lightpanda:

```yaml
- name: Start Lightpanda
  run: |
    gh release download "$LIGHTPANDA_VERSION" --repo lightpanda-io/browser \
      --pattern lightpanda-x86_64-linux --dir "$RUNNER_TEMP/lightpanda"
    chmod +x "$RUNNER_TEMP/lightpanda/lightpanda-x86_64-linux"
    "$RUNNER_TEMP/lightpanda/lightpanda-x86_64-linux" serve --host 127.0.0.1 --port 9222 \
      > "$RUNNER_TEMP/lightpanda.log" 2>&1 &
    curl -sS --fail --retry 10 --retry-delay 1 --retry-all-errors \
      http://127.0.0.1:9222/json/version
  env:
    GH_TOKEN: ${{ github.token }}
    LIGHTPANDA_VERSION: "1.0.7"
    LIGHTPANDA_DISABLE_TELEMETRY: "true"
```

Then the eval itself is one command:

```yaml
- name: Evaluate
  run: rngo eval --scenario ci
  env:
    API_BASE_URL: ${{ needs.deploy.outputs.url }}
    DATABASE_URL: ${{ steps.db.outputs.db_url }}
```

rngo's live progress display needs a TTY, so a later step queries the log with `sqlite3 -markdown` and writes it to the job summary: inputs per effect, outputs per channel, runs and failures per browser action, the first 50 browser failures with their page and error, and every signal's outcome. The whole `.rngo/evals/` directory is uploaded as an artifact, so the full log of any run can be downloaded and queried. The summary queries live in `scripts/eval-summary.sql`, which the local run uses too.

## Running it locally

The same eval runs locally with `pnpm eval`, a script that stands in for the preview. It:

1. Starts a fresh Postgres in Docker, kept in memory, so every run starts from an empty database. The spec uses a fixed seed, so a second run against the same database would collide with the first one's rows.
2. Migrates it, builds the app, and serves the production build against it on a free port.
3. Starts Lightpanda on another free port.
4. Runs `rngo eval --scenario ci` with `DATABASE_URL`, `API_BASE_URL` and `CDP_URL` set, prints the same summary as CI, and stops everything on exit.

The first two times I ran it by hand, I got the setup wrong: the app pointed at a different database than the one rngo seeded, so every page loaded and then waited 15 seconds for data that never came; then I forgot `API_BASE_URL`, so every action failed to connect. The script sets all of it, and a run takes under a minute.

## The results

From [the run](https://github.com/rngodev/takeoff/actions/runs/47472834868):

- **52,467 inputs** in all: 52,334 database rows (3,530 takes and 49 pundits among them) loaded in 48 batches, and 133 browser actions.
- **All 16 browser actions ran**, each between 1 and 40 times, and none failed.
- **40 different take pages** and **26 different pundit pages** opened.
- **Every home page visit listed all 3,530 takes.**
- **All 5 signals passed**, and the eval took about 2 minutes against the deployed preview.

| Action                           | Runs | Failed |
| -------------------------------- | ---- | ------ |
| `browser.header.logo.click`      | 6    | 0      |
| `browser.header.menu.click`      | 6    | 0      |
| `browser.header.nav.click`       | 8    | 0      |
| `browser.home.pundit-chip.click` | 4    | 0      |
| `browser.home.pundit-link.click` | 3    | 0      |
| `browser.home.take-link.click`   | 3    | 0      |
| `browser.home.visit`             | 9    | 0      |
| `browser.pundit.back-link.click` | 4    | 0      |
| `browser.pundit.missing`         | 1    | 0      |
| `browser.pundit.take-link.click` | 6    | 0      |
| `browser.pundit.visit`           | 26   | 0      |
| `browser.take.back-link.click`   | 2    | 0      |
| `browser.take.missing`           | 3    | 0      |
| `browser.take.more-takes.click`  | 8    | 0      |
| `browser.take.pundit-chip.click` | 4    | 0      |
| `browser.take.visit`             | 40   | 0      |

The audit, as `rngo eval` printed it:

```
Audit
browser-every-action-ran: 16 (passed)
browser-home-lists-every-take: 0 (passed)
browser-no-errors: 0 (passed)
browser-sampled-pundits: 26 (passed)
browser-sampled-takes: 40 (passed)
elapsed-seconds: 121.241
5 passed
0 failed
```

Each action's steps are in the log as its outputs. Here's one mobile menu action, its input and then its outputs:

```json
{
  "steps": [
    { "goto": "/takes/zwfpffxhiehhsn6-l5o5lmtj" },
    {
      "see": "h1",
      "text": "All stock market forecasters are a lock for the hall of fame"
    },
    { "click": "header button[aria-label=\"Toggle menu\"]" },
    { "click": "header > div.border-t a", "text": "Takes" },
    { "path": "/" },
    { "see": "h1", "text": "accountability" }
  ]
}
```

```
goto /takes/zwfpffxhiehhsn6-l5o5lmtj: 200
saw h1 "All stock market forecasters are a lock for the hall of fame"
clicked header button[aria-label="Toggle menu"]
clicked header > div.border-t a "Takes"
at /
saw h1 "accountability"
```

A failed action looks like this (from a local run, before the not-found effects were fixed):

```
click main a "All takes": not found at http://localhost:5179/takes/missing-2lesct5h
command exited with exit status: 1
```

## What it doesn't cover

The eval's coverage list (`.rngo/COVERAGE.md` in Takeoff, also appended to the job summary) names what it can't reach:

- **Signing up, signing in, and anything a signed-in user does.** Takeoff has no sign-up or sign-in UI yet, and no UI that writes data. With the API effects gone, sign-up isn't exercised at all.
- **Every take and pundit page.** About 3,500 takes and 50 pundits is more than a 3-minute run should open one by one. The unique cursor makes the visits a sample of distinct pages, the sample signals make sure it's big enough, and the home page check confirms every take is listed.
- **Unknown paths.** There's no catch-all route, so they render an empty page with nothing to check.
- **Layout.** Lightpanda doesn't lay pages out, so the eval checks content and navigation, not what's visible at a given screen size. Clicks go through the DOM rather than mouse coordinates for the same reason.

## Things I hit along the way

- **The not-found pages are dead ends.** The first local run failed `browser.take.missing` and `browser.pundit.missing`: they expected an "All takes" link that the not-found pages don't have. Those effects now leave through the header logo.
- **Both nav links go to `/`.** "Takes" and "Pundits" point at the home page, since there's no pundits index yet. The effects assert that, so adding the page means updating them.
- **Cancelled requests.** Lightpanda reported requests cut off by a closing page as failed with `Shutdown`, sometimes to the next action's connection. The script ignores cancellations; real failures still show up as error statuses or failed steps.
- **DNS for a new preview.** The first run on the PR failed before the eval: the preview's new hostname didn't resolve within the deploy job's two-minute smoke test. A re-run passed. That's the preview setup, not the eval, but a longer retry window would avoid it.
- **No shell quoting helper.** The `template` format has a `json` helper but nothing to quote for a shell, hence the heredoc.
