In [rngo 0.43.0](https://github.com/rngodev/rngo/releases/tag/0.43.0), I added **hooks**, which set up and tear down whatever a channel needs, and extended **scenarios** so that they can change any part of the spec.

## Hooks

Previously, channels often had to rely on external scripts to setup state or start auxiliary processes. Now a channel can configure setup steps itself with [hooks](/docs/spec/channel/hook):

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
  lightpanda-ready:
    phase: setup
    needs: [lightpanda]
    run:
      type: wait
      command: curl -fsS http://127.0.0.1:9222/json/version
      timeout: 60
```

Each hook has a `phase`, which either of:

- `setup` hooks run before the first input is sent
- `teardown` hooks run once the eval ends, even if it fails.

And a `run`, which is one of:

- [`command`](/docs/spec/channel/hook/run/command) - runs a shell command to completion
- [`service`](/docs/spec/channel/hook/run/service) - starts a long-running command, and stops it when the proxy exits
- [`wait`](/docs/spec/channel/hook/run/wait) - retries a command until it succeeds or times out

Hooks run at the same time unless one `needs` another. Here, `lightpanda-ready` checks once `lightpanda` has started.

See the [hook reference](/docs/spec/channel/hook) for more details.

## Scenarios

rngo [0.40.0](/blog/release-notes/prototypes-and-scenarios) introduced [scenarios](/docs/spec/scenario), but they could only change the `start` and `end` of a prototype. Now they're defined at the top level, and can change just about anything.

For example, this `ci` scenario changes the `start` time for all `backfill` effects, and skips the `truncate-db` hook:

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

With the CLI, you can trigger this scenario like this: `rngo eval --scenario ci`.

See the [scenario reference](/docs/spec/scenario) for more details.

## Referencing Outputs

A [`reference`](/docs/spec/effect/generator/reference) generator samples an earlier input. But sometimes you need the response to that input, like the token you get back from signing in. Now you can ask for it with `output`:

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

Here, each `take.create` input uses the token from one of the earlier `session.create` inputs.

See the [`reference` generator reference](/docs/spec/effect/generator/reference) for more details.

## Upgrading

I'm trying to avoid breaking changes, however I went ahead and broke channels - but I think it'll be worth it!

I ultimately want to have custom, shared channels and this is the first step in that direction. You'll see what I mean in future releases.

Anyway the change in question pushes all the the fields that say how a channel delivers an input under `transport`. So this:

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

Check out the [transport reference](/docs/spec/channel/transport) for more.

### Scenario

I also broke `scenarios` by moving them into a top-level position and applying them to the entire spec.

See the [scenario reference](/docs/spec/scenario) for more details

### Trigger

And finally, an effect with an `end` and a `limit`, but no `trigger` will spread its inputs evenly across the effect window.

## Honorable Mentions

- effect files can go in a subdirectory named after their prototype, so `.rngo/effects/backfill/user.create.yml` uses the `backfill` prototype by default
- the log records which inputs each `reference` sampled, so a signal can join an input to the ones it was built from
- for Rust users, `Spec::builder` replaces `Spec::with_scenario`, and there are a few other breaking changes to the API
