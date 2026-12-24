# wait

Retries a check until it passes, or until its `timeout` runs out. The [hook](/docs/spec/channel/hook) fails if the timeout runs out first, and the error shows why the last check failed.

Use it to wait for the subject, or for a [`service`](/docs/spec/channel/hook/run/service) that a hook started, to be ready.

## Parameters

A `wait` has exactly one of `http` and `command`.

### `http` — optional

A URL that must answer a GET with a 2xx status. `$VAR` and `${VAR}` in it are read from the environment, including the local `.env`.

### `command` — optional

A shell command that must exit with code 0.

### `timeout` — optional

How long to keep checking, e.g. `90s` or `2m`. Defaults to `30s`.

## Examples

### Health Endpoint

Wait for the app's health check to answer before sending any input.

```yaml
app-ready:
  phase: setup
  run:
    type: wait
    http: ${API_BASE_URL}/api/health
```

### PostgreSQL

Wait until PostgreSQL accepts connections.

```yaml
db-ready:
  phase: setup
  run:
    type: wait
    command: pg_isready -d "$DATABASE_URL"
```

### Slow Start

Give an app that runs migrations on startup longer than the default 30 seconds.

```yaml
app-ready:
  phase: setup
  run:
    type: wait
    command: curl -fsS -o /dev/null "$API_BASE_URL/api/health"
    timeout: 2m
```

A `command` check like this one lets you use any tool, such as `curl` with its own flags, where `http` isn't enough.
