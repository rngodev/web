# exec

Runs each input as a command in a sub-shell. It expects a string, and will record an error if it receives anything else. It will also record an error if the command has a non-zero exit.

Since the commands run in the shell, they can make use of features like quoting, expansions and pipes. Additionally the CLI will load the local `.env`, which means these commands can reference those environment variables.

The stdout and stderr of each command's sub-shell is recorded as an interactive [output](/docs/spec/channel#output), i.e. it includes the ID of the input that triggered it. How long each command took to run is recorded in the log's [`execs` table](/docs/reference/log#execs).

To build the command from structured input data, give the channel a [format](/docs/spec/channel/format), such as a [`template`](/docs/spec/channel/format/template).

## Parameters

### `concurrency` — optional

The maximum number of commands the channel may run at once. Defaults to `1`, which means each command finishes before the next input is sent. See [Running Several at Once](#running-several-at-once).

## Running Several at Once

With a `concurrency` above 1, rngo sends the next input without waiting for running commands to finish. This makes an eval faster if its commands spend their time waiting on the subject, and can uncover bugs that only happen when users act at the same time.

```yaml
transport:
  type: exec
  concurrency: 4
```

An input still waits for:

- any input it [references](/docs/spec/effect/generator/reference), or that [triggered](/docs/spec/effect#trigger) it, to finish
- one of the channel's commands to finish, if it is already running `concurrency` of them

Inputs are always sent in order, so when one waits, so do those after it, including those for other channels.

### Dependencies

Any other inputs may overlap, no matter how far apart their timestamps are. So, if an input needs an earlier one to have finished, it must reference it, even if it doesn't use the value:

```yaml
type: function
expression: "{'text': 'hello'}"
variables:
  # comments are rejected until they're enabled
  enabled:
    type: reference
    effect: comments.enable
```

If everything depends on some one-time setup, run it in a setup [hook](/docs/spec/channel/hook) instead.

Two inputs that reference the same input may overlap with each other, e.g. two actions by the same user. If that's a problem, send them to a channel with a `concurrency` of 1.

### Repeatability

An eval's inputs don't depend on `concurrency`: the same seed makes the same choices. But the order that the subject receives overlapping inputs can change from one eval to the next, and so can its responses, its final state and the result of any signal that depends on them.

Each command may also take longer when it competes with others, so a signal with a time limit may need a higher one. The log records [which commands overlapped](/docs/reference/log#execs).

## Examples

### cURL

Sends inputs to an API using curl.

```yaml
transport:
  type: exec
format:
  type: template
  template: curl -sS -X {{data.method}} ${API_BASE_URL:-http://localhost:5173}{{data.path}}
```

This uses a [`template`](/docs/spec/channel/format/template) format that expects the effect data to include `method` and `path` fields. The `API_BASE_URL` can be picked up either from the environment, or a local `.env`.

### Command Argument

Pass JSON to a helper script.

```yaml
transport:
  type: exec
format:
  type: template
  template: node ./scripts/browse.mjs {{shell data.actions}}
```

Instead of adding literal quotes, this uses the template's [`shell`](/docs/spec/channel/format/template#helpers) helper in case `data.actions` contains quotes or special characters.
