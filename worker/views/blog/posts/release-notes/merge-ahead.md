In [rngo 0.44.0](https://github.com/rngodev/rngo/releases/tag/0.44.0), I added a **`merge`** generator for sharing fields across effects, a **`shell`** helper for passing generated values to commands safely, and **timing** for every input an `exec` channel runs, so a signal can catch a slow page.

## Merge

Most of [Takeoff](/blog/takeoff/3-2-1-takeoff)'s tables share a few fields, like an `id` and a `created_at`, and until now every effect had to repeat them. A [`merge`](/docs/spec/effect/generator/merge) generator runs each of its `generators` and combines the objects they produce into one. So the shared fields can live in a custom generator type, and each effect merges it with its own fields:

```yaml
generators:
  row:
    generator:
      type: object
      properties:
        id: { type: string, pattern: "[a-zA-Z0-9]{32}" }
        created_at: { type: context, path: [clock, now] }
effects:
  posts.create:
    generator:
      type: merge
      generators:
        - type: row
        - type: object
          properties:
            title: { type: string, pattern: "[A-Za-z ]{10,50}" }
```

A later generator's field wins, and the merge is shallow. If any generator skips, so does the input.

See the [`merge` reference](/docs/spec/effect/generator/merge) for more details.

## Shell

An `exec` channel renders a [template](/docs/spec/channel/format/template) into a command, and generated text is exactly the kind of thing that breaks a command: a space, a quote, a `$`. The new `shell` helper inserts a value as one quoted argument, whatever it contains:

```yaml
format:
  type: template
  template: node scripts/browse.mjs {{shell data}}
```

A string is quoted as it is, and anything else as JSON. It quotes for `sh` on macOS and Linux and for `cmd` on Windows.

See the [template reference](/docs/spec/channel/format/template) for more details.

## Timing

Takeoff's home page got slow as its data grew, and nothing in its eval noticed. Now the [log](/docs/reference/log)'s `metadata` table has an `exec` row for every input an `exec` channel runs, with when it started and ended and how it exited. So a [SQL signal](/docs/spec/signal/sql) can fail when an effect is slow:

```yaml
home-page-loads-quickly:
  type: sql
  query: >
    SELECT max((m.data ->> 'ended_at') - (m.data ->> 'started_at'))
    FROM metadata m
    JOIN inputs i ON i.id = m.input_id
    WHERE m.type = 'exec' AND i.effect = 'browser.home.visit'
  expect: result < 2000
```

The same row records a command that failed, which leads to the first fix below.

## Fixes

- A [`reference`](/docs/spec/effect/generator/reference) with `output` no longer samples an input whose `exec` command failed. Before, a sign-in that printed a session and then failed could hand that session to a later action.
- An effect triggered by another effect fires once for every one of its inputs. It used to fire once when several of them shared a timestamp, and not at all for an input at the very start of the simulation.
- An effect with an `end`, a `limit` and no `trigger` can have a window shorter than `limit` milliseconds. Some of its inputs then share a timestamp.
- On Windows, a command that starts with a quoted program path, like `"C:\Program Files\tool.exe"`, no longer has its quotes stripped.

## Upgrading

No spec changes this time. Two things did change, though:

- Error messages read more cleanly: a spec error's message is no longer wrapped in backticks, and the CLI prints each error on its own line. If something matches on error text, it may need updating.
- For Rust users, a custom `LogReader` implements `next_for_effect` instead of `last_for_effect`.

See the [changelog](https://github.com/rngodev/rngo/blob/main/CHANGELOG.md) for everything else.
