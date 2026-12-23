# Channel

**Channels** are how the [proxy](/docs/concepts#proxy) delivers inputs to and captures outputs from the [subject](/docs/concepts#subject). For example:

```yaml
channels:
  db:
    transport:
      type: batch
      split: effect
      command: psql -X -v ON_ERROR_STOP=1 "$DATABASE_URL" -c "\copy $RNGO_BATCH_TABLE ($RNGO_BATCH_COLUMNS) FROM pstdin WITH (FORMAT csv)"
    format:
      type: csv
    hooks:
      truncate-db:
        phase: setup
        run:
          type: command
          command: psql -X -q -v ON_ERROR_STOP=1 "$DATABASE_URL" -c 'TRUNCATE posts, authors RESTART IDENTITY CASCADE'
  browser:
    transport:
      type: exec
    format:
      type: template
      template: |
        node scripts/browse.mjs <<'RNGO_ACTION'
        {{json data}}
        RNGO_ACTION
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

## Output

A channel _may_ produce outputs which will be added to [the log](/docs/reference/log) and may be included in a [signal](/docs/spec/signal).

**Interactive** outputs always include an `input_id` foreign key to the input that caused it. Currently, these will only come from channels with an `exec` transport.

**Ambient** outputs come from `stream` and `batch` transports, and from a channel's [hooks](/docs/spec/channel/hook). They may come from channels that take inputs, or from read-only channels.

## Hooks

A channel may use [hooks](/docs/spec/channel/hook) to set itself up before it receives inputs, or to clean up afterwards: truncating a database, starting a headless browser, or checking that the subject is ready.

## Parameters

### `transport` — required

How the channel delivers inputs: a `type`, such as `exec`, `stream` or `batch`, plus that type's own fields. See the [transport reference](/docs/spec/channel/transport).

### `format` — optional

Defines how it will transform an input prior to sending it to the system. If no format is specified, the input's JSON-encoded data will be sent.

See the [format reference](/docs/spec/channel/format).

### `hooks` — optional

A map of named hooks to run before the channel receives its first input, or after it receives its last. See the [hook reference](/docs/spec/channel/hook).
