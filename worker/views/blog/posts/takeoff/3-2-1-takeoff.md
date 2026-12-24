The goal for rngo is to be the fastest way to learn what your code actually does, because that's how you can ensure quality without sacrificing development velocity.

To show how it works, I started building this app called [Takeoff](https://github.com/rngodev/takeoff), whose code I will never read. The only tools I will use to ensure quality are [Cloudflare preview workers](https://developers.cloudflare.com/workers/previews/), [Lightpanda](https://lightpanda.io), feature flags and of course rngo.

This is the first post in a series that will document the development of Takeoff, which will serve as the best example of how to use rngo. So let's get into what I've done so far.

## The App

I consume a lot of sports media and thought it would be fun to track all the takes of my favorite podcasters, writers and talking heads. So that's the idea behind Takeoff - I'm calling it "the home of competitive punditry". As far as resources goes, it has:

1. **pundits** - famous media people who talk about sports
2. **takes** - a prediction or point-of-view of a pundit on a particular topic
3. **position** - whether a user agrees or disagrees with a take
4. **resoultion** - whether a take ended up being true or false

From a technical standpoint, Takeoff is just a React SPA with a Hono API, served by Cloudflare Workers, with data in Neon Postgres. It currently has just three pages:

- `/`: every take, a pundit chip for each pundit, and stats.
- `/takes/:slug`: one take, a back link and a chip for its pundit, and the pundit's other takes.
- `/pundits/:slug`: one pundit and their takes.

## The Spec

Of course Takeoff has a rngo spec at [`.rngo/spec.yml`](https://github.com/rngodev/takeoff/blob/main/.rngo/spec.yml). It has two [prototypes](/docs/spec/prototype):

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

`backfill` effects write rows to the `db` channel to simulate historical usage. For now, I added a `ci` scenario that reduces the backfill from 31 days to 5. It's still a decent amount of data, but my goal is to expand the window to a full year.

`realtime` effects hit the app once the backfill is complete via the `browser` channel.

## Channels

The `db` channel is a [`batch` channel](/docs/spec/channel/transport/batch), which means we buffer before uploading to Neon to efficiently load the large number of inputs these effects generate.

```yaml
type: batch
split: effect
command: psql -X -q -v ON_ERROR_STOP=1 "$DATABASE_URL" -c "\copy $RNGO_BATCH_TABLE ($RNGO_BATCH_COLUMNS) FROM '$RNGO_BATCH_FILE' WITH (FORMAT csv)"
format:
  type: csv
```

The `browser` channel is an [`exec` channel](/docs/spec/channel/transport/exec), which executes the command built by the template on each input.

```yaml
format:
  type: template
  template: |
    node scripts/browse.mjs <<'RNGO_ACTION'
    {{json data}}
    RNGO_ACTION
type: exec
```

Obviously [`scripts/browse.mjs`](https://github.com/rngodev/takeoff/blob/main/scripts/browse.mjs) is doing most of the work here. It connects to Lightpanda and runs the generated steps, e.g.:

```js
//   { "goto": "/takes/abc" }                    open a path
//   { "see": "h1", "text": "All rookies ..." }  wait for an element (containing text)
//   { "click": "tbody a", "text": "Josh" }      click an element (containing text)
//   { "path": "/" }                             wait for the URL path
//   { "pathStartsWith": "/takes/" }             wait for a URL path with this prefix
//   { "count": "tbody tr" }                     print how many elements match
```

The script prints each step taken to stdout and any failures or error logs to stderr, each of which `exec` records in the [log](/docs/reference/log).

## Effects

There's a `backfill` [effect](/docs/spec/effect) for each table in the databse. Here's the [`positions.create`](https://github.com/rngodev/takeoff/blob/main/.rngo/effects/positions.create.yml) effect:

```yaml
prototype: backfill
trigger: hz(200, hour)
metadata:
  table: positions
generator:
  type: object
  properties:
    id:
      type: string
      pattern: "[a-zA-Z0-9]{32}"
    user_id:
      type: function
      expression: user.id
      variables:
        user:
          type: reference
          effect: users.create
    take_id:
      type: function
      expression: take.id
      variables:
        take:
          type: reference
          effect: takes.create
    stance:
      type: select
      options:
        - weight: 3
          generator: { type: constant, value: agree }
        - weight: 2
          generator: { type: constant, value: disagree }
    created_at:
      type: context
      path: ["clock", "now"]
    deleted_at:
      type: constant
      value: null
```

And there's a `realtime` effect for pretty much anything a user can do in the browser. I told Claude to be exhaustive, but `backfill` produces a lot of takes so we ended up sampling. For example, here's [`browser.take.pundit-chip.click`](https://github.com/rngodev/takeoff/blob/main/.rngo/effects/browser.take.pundit-chip.click.yml):

```yaml
prototype: realtime
channel: browser
trigger: hz(2, minute)
generator:
  type: function
  expression: >-
    {'steps': [
      {'goto': '/takes/' + take.slug},
      {'see': 'h1', 'text': take.headline},
      {'click': 'h1 ~ div a[href^="/pundits/"]'},
      {'pathStartsWith': '/pundits/'},
      {'see': 'h1'}
    ]}
  variables:
    take:
      type: reference
      effect: takes.create
```

You can see how it constructs steps that will be sent along to Lightpanda. It's also worth noting that it [references](/docs/spec/effect/generator/reference) takes that were created during backfill.

## Signals

The final part of the spec is signal definition. For example, `browser-no-errors` surfaces error outputs from browser effects:

```yaml
type: sql
query: >
  select count(*) from outputs
  where channel = 'browser' and level = 'error';
expect: result == 0
```

It also defines an expectation on the query results which will fail `rngo eval` and thus CI if not met. Right now there are four other signals that also define invariants on the browser effects.

## `eval` in CI

I run `rngo eval` in Github Actions on every PR push, so I need to bring up a running instance of the app for every PR. To do so the `deploy` job in the [`preview` Github Actions workflow](https://github.com/rngodev/takeoff/blob/main/.github/workflows/preview.yml) does the following:

1. Create a Neon branch of the PR at `preview/pr-<number>` when opened, or reset the DB to the parent on subsequent commits.
2. Run DB migrations
3. Build the app and deploy a Worker to `pr-<number>-preview.takeoff.social`

Once the app is available, the `eval` job does the following:

2. Install Lightpanda and run `lightpanda serve`
3. Install `rngo` and runs `rngo eval --scenario ci`
4. Outputs an eval summary to the job output
5. Uploads `.rngo/evals/` directory is uploaded as an artifact

Of course, if `rngo eval` fails, the job fails. If that happens, I can check the eval summary in the job output, the log artifact or the app itself, which stays up until the PR is merged or closed.

## `eval` Locally

You can also run `rngo eval` locally, but its easiest to use `pnpm eval` wrapper script right now. It will:

1. Start a fresh, in-memory Postgres in Docker and migrates it
2. Builds the app and serves it
3. Runs `lightpanda serve`
4. Runs `rngo eval --scenario ci` with `DATABASE_URL`, `API_BASE_URL` and `CDP_URL` set
5. Outputs a summary and tears everything down

## Results

It's still very early days for rngo - I'd describe it as an interesting combination of a database seed and a smoke test. The primitives are quite low-level which means that it needs a lot of supporting scripts.

That being said, with the help of the [rngo skill](https://github.com/rngodev/agent), Claude was able to bootstrap a pretty useful setup. Here are some stats from [one of the CI runs](https://github.com/rngodev/takeoff/actions/runs/47474017112):

- **52,453 inputs** in all: 52,334 database rows loaded in 48 batches, and 119 browser actions
- **All 14 browser actions ran**, each between 1 and 40 times, and none failed
- **40 different take pages** and **26 different pundit pages** opened
- **Every home page visit listed all 3,530 takes.** So I guess I need to paginate
- **All 5 signals passed**, and the eval took under 3 minutes against the deployed preview

But for rngo to be a tool that drives human understanding of and confidence in the code, we'll need higher-level concepts, better reporting and larger scale. Look out for that in the near future.
