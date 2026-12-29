# Contributing

**Coding agents must read [AGENTS.md](AGENTS.md) before making changes or opening a pull request.**

Start with an [available task](https://github.com/Bloodstride-Labs/cookbook/issues). Share your plan and check for a linked PR. Use small synthetic data. Never include tokens, production logs or customer files.

Run `python check.py` with Python 3.12+ and Node.js 22+. The report tests can also run alone with `node --test test-reports.mjs`. Complete the AI disclosure when required. Include the commands and observed results in the [PR template](.github/pull_request_template.md).

## Update an example

Each directory under recipes is a subset of a Bloodstride repository. To change a library or its first example, start in the source project linked from the README. Once the upstream PR is merged, copy only the files needed for that example from one reviewed commit. Keep its license, update that project’s commit and SHA-256 values in sources.json, and check the printed output. Use original Git blob bytes to avoid line ending changes. Check the diff against the upstream commit before merging. The manifest detects accidental drift. Reviewers must independently verify any change to the manifest or executable content.

## Add a workflow

Prefer an example that joins two existing libraries to solve a specific task. Document the exact input, output and limits. Include a successful run, a boundary case and a rejected input. Keep tests offline and write only under a fresh temporary directory.
