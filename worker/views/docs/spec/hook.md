# Hook

A **hook** is a command, service or check that the [proxy](/docs/concepts#proxy) runs for a [channel](/docs/spec/channel), either before the channel receives its first input or after it receives its last. Hooks live in the channel's `hooks` map, under names you choose:

```yaml
channels:
  browser:
    transport:
      type: exec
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
          http: http://127.0.0.1:9222/json/version
      app-ready:
        phase: setup
        run:
          type: wait
          http: ${API_BASE_URL}/api/health
```

Here `lightpanda` and `app-ready` start together, and `lightpanda-ready` starts once `lightpanda` has. The first input is sent once all three have succeeded.

A hook may, for example:

- truncate a database
- start an auxiliary service, e.g. a headless browser
- check that the subject is ready

A hook should not deploy or start the subject itself - this should be handled by a process outside of rngo.

## Parameters

### `phase` — required

When the hook runs:

- `setup` hooks run before the channel receives its first input. If one fails, the eval stops before sending anything.
- `teardown` hooks run once the eval ends, however it ends (finished, failed or stopped with ctrl-c). If one fails, a warning is logged.

### `run` — required

What the hook does: a `type`, plus that type's fields. See the [run types](#run-types).

### `needs` — optional

The names of the channel's other hooks that must succeed before this one starts. A `teardown` hook can need `setup` hooks, but not the other way around.

## Order

A hook starts as soon as every hook it `needs` has succeeded, so hooks that don't need each other run at the same time. The order hooks are written in doesn't matter.

During setup, a hook that fails stops the hooks still running, and no more start. So does a service that exits.

Teardown hooks run before rngo stops the services that setup started, so they can still use them. A teardown hook is skipped, with a warning, if a hook it needs failed, or if it needs a setup hook that didn't succeed. The other teardown hooks still run.

rngo checks the hooks before running any. These are errors:

- a `needs` that names a hook the channel doesn't have
- hooks that need each other in a cycle
- a `setup` hook that needs a `teardown` hook
- a `teardown` hook that runs a `service`

## Run Types

A hook's `run` is a [discriminated union](/docs/spec#discriminated-unions) of these types. Commands run in the same shell as [transport](/docs/spec/transport) commands, so they can use the variables in the local `.env`.

- [command](/docs/spec/hook/command) - runs a shell command to completion
- [service](/docs/spec/hook/service) - starts a long-running command that stays up until the eval ends
- [wait](/docs/spec/hook/wait) - retries a check until it passes

## Hooks in Scenarios

Because hooks are named, a [scenario](/docs/spec/scenario) can remove one with `null`, for example where something else has already prepared the system:

```yaml
# .rngo/scenarios/ci.yml
channels:
  db:
    hooks:
      truncate-db: null
```

A scenario can also replace or add a hook, or clear all of a channel's hooks with `hooks: null`. Removing a hook that another hook `needs` is an error, so remove both.

## Hooks in the Log

Each line a hook's command prints is logged as an [output](/docs/spec/channel#output) of its channel, with no `input_id`: stdout at `info` and stderr at `warning`. Each hook also writes a `hook` metadata row naming it, with its start and end times and its exit status, whether its check passed, or that it was skipped. See [the log reference](/docs/reference/log) for the details.
