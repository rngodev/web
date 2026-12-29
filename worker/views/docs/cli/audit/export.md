# `rngo audit export`

Prints the results of an [eval](/docs/cli/eval), for scripts, CI and people to read:

```bash
rngo audit export
```

It reads the eval's [log](/docs/reference/log), and nothing else: it doesn't run anything, change the log or need the [spec](/docs/spec).

It exits with a code of 0 if the results were printed, even if the eval failed, since `rngo eval` already reports that with its own exit code. If the eval can't be found or read, it prints an error to stderr, nothing to stdout, and exits with a code of 1.

## Flags

### --eval

The eval to export. Defaults to the last one. It can be:

- an eval's ID, i.e. the name of its directory in `.rngo/evals`
- the path of an eval's directory
- the path of a `log.sqlite` file

```bash
rngo audit export --eval 01a2c35a-0e1a-70f5-92b4-6ebc7e9b6f53
rngo audit export --eval ~/Downloads/evals/01a2c35a-0e1a-70f5-92b4-6ebc7e9b6f53
```

An eval that fails before it starts, such as when its spec is invalid, gets no directory, so the last eval is then an earlier one.

### --format

`json`, the default, or `markdown`. Both have the same results.

## Markdown

`--format markdown` prints a summary with a table for each kind of result, leaving out any that would be empty:

```markdown
# Eval failed

- Eval: 01a2c35a-0e1a-70f5-92b4-6ebc7e9b6f53
- Started: 2026-12-29T19:49:48.701Z, took 0.6s
- Seed: 1

## Signals

| Signal       | Result     | Value | Expected    |
| ------------ | ---------- | ----- | ----------- |
| failed-posts | **failed** | 2     | result == 0 |
| posts        |            | 5     |             |

## Failed inputs (1)

| Input | Effect      | Data                     | Errors                                                          |
| ----- | ----------- | ------------------------ | --------------------------------------------------------------- |
| 3     | post.create | {"id":3,"title":"vpasq"} | 500 Internal Server Error<br>command exited with exit status: 1 |

## Inputs

| Effect      | Inputs | Failed |
| ----------- | ------ | ------ |
| post.create | 5      | 1      |

## Outputs

| Channel | Level | Outputs |
| ------- | ----- | ------- |
| api     | error | 2       |
```

### GitHub Actions

Append it to the job summary to show the results on the workflow run's page. The step needs `if: always()`, or it is skipped when the eval fails:

```yaml
- name: Evaluate
  run: rngo eval

- name: Summarize
  if: always()
  run: rngo audit export --format markdown >> "$GITHUB_STEP_SUMMARY"
```

## JSON

The same eval as JSON:

```json
{
  "version": 1,
  "eval": {
    "id": "01a2c35a-0e1a-70f5-92b4-6ebc7e9b6f53",
    "status": "failed",
    "error": null,
    "seed": 1,
    "scenarios": [],
    "started_at": "2026-12-29T19:49:48.701Z",
    "ended_at": "2026-12-29T19:49:49.301Z"
  },
  "signals": [
    {
      "name": "failed-posts",
      "status": "failed",
      "value": 2,
      "expectation": "result == 0",
      "error": null
    },
    {
      "name": "posts",
      "status": "unchecked",
      "value": 5,
      "expectation": null,
      "error": null
    }
  ],
  "failures": {
    "inputs": {
      "total": 1,
      "items": [
        {
          "input_id": 3,
          "effect": "post.create",
          "channel": "api",
          "data": "{\"id\":3,\"title\":\"vpasq\"}",
          "errors": {
            "total": 2,
            "items": ["500 Internal Server Error", "command exited with exit status: 1"]
          }
        }
      ]
    },
    "hooks": { "total": 0, "items": [] },
    "outputs": { "total": 0, "items": [] }
  },
  "effects": [{ "name": "post.create", "inputs": 5, "failed": 1 }],
  "outputs": [{ "channel": "api", "level": "error", "count": 2 }]
}
```

- `version` - the version of this format. See [versions](#versions).
- `eval` - which eval it was and how it went
  - `status` - how it ended:
    - `passed` - it finished, and every expectation held
    - `failed` - it finished, but a signal failed or errored, or a [service](/docs/spec/channel/hook/run/service) exited early
    - `stopped` - it was interrupted
    - `errored` - it broke before it could finish
    - `unknown` - the log doesn't say, because the eval was killed, is still running, or ran with an older rngo
  - `error` - why it broke or stopped, if it ended with an error
  - `seed`, `scenarios`, `started_at` and `ended_at` - what it ran with and when, or null if the log doesn't say
- `signals` - each [signal](/docs/spec/signal)'s `value`, `expectation` and `status`: `passed`, `failed`, `errored` if it couldn't be evaluated, or `unchecked` if it has no expectation
- `failures` - what went wrong along the way. See [failures](#failures).
- `effects` - how many `inputs` each effect sent, and how many of them `failed`
- `outputs` - how many outputs each channel logged at each level, including those of its hooks

## Failures

An eval can pass with failures, since only its signals and services decide that. To fail an eval when an input does, add a [signal](/docs/spec/signal) that checks for it.

- `inputs` - inputs that failed. An input sent to an [`exec`](/docs/spec/channel/transport/exec) channel failed if its command did; writing to stderr isn't enough. On any other channel, it failed if it has an error output.
- `hooks` - [hooks](/docs/spec/channel/hook) that failed, including services that exited early, with the last things they wrote to stderr
- `outputs` - error outputs tied to no input or hook, such as what a [`stream`](/docs/spec/channel/transport/stream) command writes to stderr

Each has the `total` number of failures and lists the first 50 as `items`. A failure lists up to 10 errors. An error, or an input's `data`, is cut to 500 characters, ending in `…`. The rest is in the [log](/docs/reference/log), where a failed input's `input_id` is its `id`.

## Versions

The JSON follows version 1 of the format, which has a [JSON Schema](https://raw.githubusercontent.com/rngodev/rngo/main/schema/audit-export/v1.schema.json).

A release of rngo may add fields without changing the version, so ignore any you don't know. Removing or renaming a field, or changing what it holds, comes with a new version.

The Markdown is for people, and may change in any release.
