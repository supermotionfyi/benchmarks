# Contributing

Corrections are welcome, above all from people who know Remotion, HyperFrames or FFrames better than we do.

## A tool is set up badly

Open a pull request against its folder in [`tools/`](tools), or an issue if you only know the fix. Please include:

- what to change, and the page of the tool's documentation it comes from
- whether it is for the `default` or the `tuned` track
- that the picture still matches the scene file in [`scenes/`](scenes)

Times from your own machine help to explain a change, but the published results all come from one machine. We measure an accepted change there before we publish it.

## A number looks wrong

Open an issue with the file in [`results/`](results) and what you expected to see.

## Rules

[METHODOLOGY.md](METHODOLOGY.md) says how everything is measured, and lists every change with its reason. [WORKING.md](WORKING.md) says what each tool folder must contain.

## Before you open a pull request

If you change results or Markdown files, run:

```sh
python3 docs/charts.py --check
python3 docs/check-links.py
```
