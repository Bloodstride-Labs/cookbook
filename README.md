# Bloodstride Cookbook

**Run all 17 Bloodstride libraries from one checkout.** No package installation, compiler, camera, API token or live service is needed. The examples use the projects’ own Blood WebAssembly builds and the Pulse ASGI Python log reader.

## Make a report from CSV

Use Node.js 22 or newer. After cloning, these commands work offline.

~~~sh
git clone https://github.com/Bloodstride-Labs/cookbook.git
cd cookbook
node reports.mjs orders.csv output
~~~

Open the spreadsheet, Word document or PDF in the new output folder. The same totals are also in JSON. [Csvstride](https://github.com/Bloodstride-Labs/csvstride) reads the rows and [Bloodframe](https://github.com/Bloodstride-Labs/bloodframe) groups them. [Sheetstride](https://github.com/Bloodstride-Labs/sheetstride), [Docstride](https://github.com/Bloodstride-Labs/docstride) and [Pagestride](https://github.com/Bloodstride-Labs/pagestride) each render that table.

| Region | Recorded | Missing | Sum |
| --- | ---: | ---: | ---: |
| East | 2 | 0 | 40 |
| West | 1 | 1 | 0 |
| North | 0 | 1 | N/A |
| Paris, TX | 1 | 0 | 12 |

East includes a return. West recorded a zero. North had no recorded amount. The formatted reports show N/A for North. In JSON check the recorded count before reading the exact sum string.

Try [orders.csv](orders.csv) or supply your own UTF-8 CSV with exactly two columns named `region` and `amount`. Keep amounts blank or use signed 32-bit integers in a single unit such as cents. Region names start with an ASCII letter and allow up to 24 characters including letters, digits, spaces, commas, underscores and hyphens. Trim surrounding spaces. The limits are 1 MiB, 10,000 data rows and 100 groups. Use a new output directory each time. All formats render before writing starts. An I/O failure during export may leave partial output in the new directory.

## Measure downtime across overlapping incidents

Run `node downtime.mjs incidents.json` with Node.js 22+. The [example input](incidents.json) contains four reports from two time zones. Adding their durations gives 45 minutes. After removing overlap, the service was down for **35 minutes** in a one-hour window.

| UTC period | Active reports | Downtime counted |
| --- | ---: | ---: |
| 09:05–09:25 | 2 at the peak, from 09:15 to 09:20 | 20 minutes |
| 09:35–09:50 | 2 at the peak, from 09:40 to 09:45 | 15 minutes |

[Timestride](https://github.com/Bloodstride-Labs/timestride) parses timestamps with explicit offsets. The [recipe](downtime.mjs) uses the window start as zero, sorts and clips each incident, and passes signed 32-bit millisecond offsets to [Spanstride](https://github.com/Bloodstride-Labs/spanstride). A start at the exact end of another outage adds no overlap. Duplicate reports count separately for concurrency but only once for downtime.

The JSON result uses UTC timestamps and integer milliseconds. The element at index k in `millisecondsByConcurrency` gives the time with exactly k active reports. Bin zero is uptime. `peakRanges` includes every tied maximum. With no outages the peak is zero and its range list is empty.

Supply a UTF-8 JSON file up to 1 MiB with one `window` pair and up to 10,000 `intervals` pairs. Each pair must be increasing. Durations and endpoint offsets must fit signed 32-bit milliseconds, even for incidents outside the window. Split longer reports into shorter windows. Run `node --test test-downtime.mjs` for boundary cases.

## Run one recipe

Use Python 3.12 or newer with Node.js 22 or newer on your path.

~~~sh
python check.py maskstride
python check.py
~~~

The first command counts two objects in a synthetic image. The second checks every snapshot, runs all examples and tests both report generators. On a system where Python is named python3, use that command instead.

| Recipe | Expected result | Source project |
| --- | --- | --- |
| [Reconcile returns and missing orders](recipes/bloodframe/examples/first-run.mjs) | `East 40, West 0, missing 1` | [bloodframe](https://github.com/Bloodstride-Labs/bloodframe) |
| [Read a quoted shipping manifest](recipes/csvstride/examples/first-run.mjs) | `0007 to Paris, TX` | [csvstride](https://github.com/Bloodstride-Labs/csvstride) |
| [Create a DOCX file in memory](recipes/docstride/examples/first-run.mjs) | `DOCX ready` | [docstride](https://github.com/Bloodstride-Labs/docstride) |
| [List unclaimed issues offline](recipes/forgestride/examples/first-run.mjs) | `Available issue 17` | [forgestride](https://github.com/Bloodstride-Labs/forgestride) |
| [Find motion inside a doorway](recipes/framegate/examples/first-run.mjs) | `1 changed pixel at (2, 1)` | [framegate](https://github.com/Bloodstride-Labs/framegate) |
| [Read an exact invoice ID](recipes/jsonstride/examples/first-run.mjs) | `9007199254740993` | [jsonstride](https://github.com/Bloodstride-Labs/jsonstride) |
| [Count bright objects in a tiny image](recipes/maskstride/examples/first-run.mjs) | `2 objects, 8 pixels` | [maskstride](https://github.com/Bloodstride-Labs/maskstride) |
| [Check a forecast against a baseline](recipes/mathstride/examples/first-run.mjs) | `MAE 0.67, worst row 0` | [mathstride](https://github.com/Bloodstride-Labs/mathstride) |
| [Create a PDF file in memory](recipes/pagestride/examples/first-run.mjs) | `PDF ready` | [pagestride](https://github.com/Bloodstride-Labs/pagestride) |
| [Find clipped audio in a partial block](recipes/peakstride/examples/first-run.mjs) | `Clipped blocks 0, 2` | [peakstride](https://github.com/Bloodstride-Labs/peakstride) |
| [Check the latency budget for a batch](recipes/pulse-asgi/examples/first_run.py) | `Slow window starts at line 3` | [pulse-asgi](https://github.com/Bloodstride-Labs/pulse-asgi) |
| [Place a cropped detection on a canvas](recipes/runmask/examples/first-run.mjs) | `3 foreground pixels` | [runmask](https://github.com/Bloodstride-Labs/runmask) |
| [Create a XLSX file in memory](recipes/sheetstride/examples/first-run.mjs) | `XLSX ready` | [sheetstride](https://github.com/Bloodstride-Labs/sheetstride) |
| [Count downtime without double counting](recipes/spanstride/examples/first-run.mjs) | `12 minutes down, 3 minutes clear` | [spanstride](https://github.com/Bloodstride-Labs/spanstride) |
| [Flag ambiguous product names](recipes/textstride/examples/first-run.mjs) | `Review bat or cot` | [textstride](https://github.com/Bloodstride-Labs/textstride) |
| [Measure an incident across a clock change](recipes/timestride/examples/first-run.mjs) | `60 minutes elapsed` | [timestride](https://github.com/Bloodstride-Labs/timestride) |
| [Attach a recent quote to each trade](recipes/windowjoin/examples/first-run.mjs) | `101, missing, 0` | [windowjoin](https://github.com/Bloodstride-Labs/windowjoin) |

## Contribute

[Choose a first issue](https://github.com/Bloodstride-Labs/cookbook/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) · [Find work across the libraries](https://github.com/Bloodstride-Labs/.github/blob/main/profile/CONTRIBUTOR_GUIDE.md) · [Contribution guide](CONTRIBUTING.md)

Coding agents must read [AGENTS.md](AGENTS.md) before proposing a change.

The [source manifest](sources.json) records the exact source commit and SHA-256 digest for each included file. Each snapshot includes its upstream license. These are worked examples of specific revisions, with no promise that the latest APIs are identical. See the [MIT license](LICENSE) and [Blood runtime notice](recipes/maskstride/site/BLOOD-LICENSE.txt).
