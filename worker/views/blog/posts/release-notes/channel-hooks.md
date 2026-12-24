In [rngo 0.43.0](https://github.com/rngodev/rngo/releases/tag/0.43.0), I added **hooks**, which set up and tear down whatever a channel needs, and extended **scenarios** so that they can change any part of the spec.

## The Problem

In [3,2,1 Takeoff](/blog/takeoff/3-2-1-takeoff), I said that rngo needs a lot of supporting scripts. For example, Takeoff's `browser` channel runs actions in [Lightpanda](https://lightpanda.io/), so before every eval something had to start Lightpanda, wait until it was ready, and stop it afterwards. And I had to write that twice: once in the GitHub Actions workflow and again in the `pnpm eval` script.

## Hooks

Now a channel can do this itself, with [hooks](/docs/spec/channel/hook):

```yaml
transport:
  type: exec
format:
  type: template
  template: ...
hooks:
  lightpanda:
    phase: setup
    run:
      type: service
      command: lightpanda serve --host 127.0.0.1 --port 9222
  lightpanda-available:
    phase: setup
    needs: [lightpanda]
    run:
      type: wait
      command: curl -fsS http://127.0.0.1:9222/json/version
      timeout: 60
```

Each hook has a `phase`: `setup` hooks run before the first input is sent, and `teardown` hooks run once the eval ends, even if it fails.

What the hook does is up to `run`, which is one of:

- [`command`](/docs/spec/channel/hook/run/command) - runs a shell command to completion
- [`service`](/docs/spec/channel/hook/run/service) - starts a long-running command, and stops it when the eval ends
- [`wait`](/docs/spec/channel/hook/run/wait) - retries a command until it succeeds or times out

Hooks run at the same time unless one `needs` another. Here, `lightpanda-available` starts checking once `lightpanda` has started.

If a `setup` hook fails, the eval stops before sending anything. If a `teardown` hook fails, you just get a warning. Either way, the hooks' output ends up in the [log](/docs/reference/log).

With this, the code that managed Lightpanda is gone from both the workflow and the script. The script still has to start Postgres and serve the app, but it's a start.

## Scenarios

I introduced [scenarios](/docs/spec/scenario) in [0.40.0](/blog/release-notes/prototypes-and-scenarios), but they could only change the `start` and `end` of a prototype. Now they're defined at the top level, and can change just about anything.

For example, Takeoff's `db` channel now has a `truncate-db` hook, so that each eval starts from an empty database. But CI resets the database before it deploys, so the `ci` scenario removes the hook:

```yaml
scenarios:
  ci:
    type: merge
    value:
      prototypes:
        backfill:
          start: now - days(5)
      channels:
        db:
          hooks:
            truncate-db: null
```

When you run `rngo eval --scenario ci`, `value` is merged into the rest of the spec. So the backfill is shorter, `truncate-db` is gone, and everything else stays the same.

`merge` is the only `type` for now, but this leaves room for others. And like effects and channels, a scenario can go in its own file, e.g. `.rngo/scenarios/ci.yml`.

## Referencing Outputs

A [`reference`](/docs/spec/effect/generator/reference) generator samples an earlier input. But sometimes what you need is the response to that input, like the token you get back from signing in. Now you can ask for it with `output`:

```yaml
effects:
  session.create:
    channel: api
    generator: ...
  take.create:
    channel: api
    generator:
      type: function
      expression: "{'token': session.output.token, 'headline': headline}"
      variables:
        session:
          type: reference
          effect: session.create
          output:
            parse: json
        headline:
          type: string
          pattern: "[A-Z][a-z]{5,20}"
```

Here, each `take.create` input uses the token from one of the earlier sign-ins. The sampled input is also available, as `session.input`.

This only works if the channel knows which output belongs to which input, so you can't use it with an effect on a `stdout`, `stream` or `batch` channel.

## Upgrading

A couple of releases ago, I said I'd make a best effort to avoid breaking things. This release breaks every spec that defines a channel. I think the result is worth it, and I'd rather do it now than after 1.0, but sorry about that.

First, the fields that say how a channel delivers inputs are now under `transport`. So this:

```yaml
type: stream
command: psql -q $DATABASE_URL
format:
  type: sql
```

becomes this:

```yaml
transport:
  type: stream
  command: psql -q $DATABASE_URL
format:
  type: sql
```

Second, if you have scenarios, move them out of your prototypes and into the top-level form above.

rngo will report an error if you miss either of these, but there's one change that it won't tell you about: an effect with an `end` and a `limit`, but no `trigger`, now spreads its inputs evenly across the whole window instead of firing once a day from the start. To keep the old behavior, set `trigger: hz(1, day)`.

See [MIGRATING.md](https://github.com/rngodev/rngo/blob/main/MIGRATING.md) for more. You can also update your skills, and have your coding agent do it:

```bash
❯ rngo skills install
```

## Honorable Mentions

- effect files can go in a subdirectory named after their prototype, so `.rngo/effects/backfill/user.create.yml` uses the `backfill` prototype by default
- every effect has a fully qualified key, like `takeoff/user.create`, and the log records its parts in separate columns
- the log records which inputs each `reference` sampled, so a signal can join an input to the ones it was built from
- for Rust users, `Spec::builder` replaces `Spec::with_scenario`, and there are a few other breaking changes to the API

See the [CHANGELOG](https://github.com/rngodev/rngo/blob/main/CHANGELOG.md) for all the details.
