# DSA Learning Studio

An interactive companion for learning data structures and algorithms with this
repository (it pairs well with William Fiset's *Data Structures Easy to Advanced*).

```bash
python3 dashboard/server.py            # http://127.0.0.1:8765/
python3 dashboard/server.py --port 8766
```

Stop it with `Ctrl-C`. It needs only Python's standard library; running Java code
needs Bazel and a JDK.

## What's inside

- **Guided path** (sidebar): Big-O → Arrays/Stacks/Queues → Linked Lists →
  Trees & Heaps → Hash Tables → Graphs → Sorting & Searching → Dynamic Programming.
  Progress is saved in your browser. "More in this repo" and "Beyond the path"
  list every other source file.
- **Playgrounds**: step-by-step visualizers with your own input. Use
  Next / Prev / Play / Reset, the scrubber, the speed slider, or the keyboard
  (`←` `→` step, `Space` play, `R` reset). Pseudocode lines and live variables
  stay in sync with each step.
- **Concept breakdown**: a plain-English explanation, analogy, Big-O table,
  when to use it, pitfalls, matching course videos, and links to `slides/` and
  `references/`.
- **Java source** from `src/` with syntax highlighting.
- **Run the real code**: `bazel run` a topic's `main()` or `bazel test` its tests
  and see the output live.

## Files

| Path | Purpose |
|---|---|
| `server.py` | Catalog of sources, Bazel targets, slides; runs catalogued Bazel targets only |
| `index.html` | App shell |
| `static/curriculum.js` | Lesson order and content (edit this to add lessons) |
| `static/core.js` | Step player and shared renderers |
| `static/viz-*.js` | Visualizers (linear, trees, hash, graph, sort/search, DP, Big-O) |
| `static/app.js` | Sidebar, routing, code viewer, run panel |

The server binds to `127.0.0.1` and never runs arbitrary shell commands.
