# DSA Learning Studio

An interactive, dependency-free dashboard for learning data structures and
algorithms. Step through each algorithm with your own input and watch the
pseudocode, variables, and data structure change together.

**[Live demo](https://megersaleliso.github.io/dsa-learning-studio/)**: all lessons and playgrounds.
The Java source and run panels need the local server.

## Run it

```bash
python3 server.py            # http://127.0.0.1:8765/
python3 server.py --port 8766
```

It needs only Python 3.9+ and a browser. Stop it with `Ctrl-C`.

## What's inside

- **Guided path**: Big-O → Arrays/Stacks/Queues → Linked Lists → Trees & Heaps →
  Hash Tables → Graphs → Sorting & Searching → Dynamic Programming. Progress is
  saved in your browser.
- **Playgrounds**: step-by-step visualizers with Next / Prev / Play / Reset, a
  scrubber, a speed slider, and keyboard control (`←` `→` step, `Space` play,
  `R` reset).
- **Concept breakdowns**: a plain-English explanation, Big-O table, when to use
  it, and common pitfalls for every lesson.
- **Java source and tests** (optional): read, run, and test the matching
  implementations from William Fiset's algorithms repository.

## Optional: add the Java source

The lessons pair with [williamfiset/algorithms](https://github.com/williamfiset/algorithms).
That code is not bundled here. To enable the source viewer, clone it into
`algorithms/` (ignored by Git). This fetches only the code, not the slides:

```bash
git clone --depth 1 --filter=blob:none --sparse https://github.com/williamfiset/algorithms
git -C algorithms sparse-checkout set src
```

Restart the server afterwards. If you already have a checkout elsewhere, use
`python3 server.py --algorithms /path/to/algorithms` or set `ALGORITHMS_DIR`.
Lessons link to matching slides when the checkout includes `slides/`.

The run and test buttons also need [Bazel](https://bazel.build) and a JDK. The
integration was built against upstream commit `da35c18`.

## Files

| Path | Purpose |
|---|---|
| `server.py` | Local server, source catalog, and Bazel runner |
| `index.html` | App shell |
| `static/curriculum.js` | Lesson order and content (edit this to add lessons) |
| `static/core.js` | Step player and shared renderers |
| `static/viz-*.js` | Visualizers (linear, trees, hash, graph, sort/search, DP, Big-O) |
| `static/app.js` | Sidebar, routing, code viewer, run panel |
| `tests/` | Server tests: `python3 -m unittest discover tests` |

The server binds to `127.0.0.1` by default and runs only Bazel targets found in
the checkout, never arbitrary shell commands.

## Credits

Several visualizers and their pseudocode are modelled on the Java implementations
in [williamfiset/algorithms](https://github.com/williamfiset/algorithms) (MIT).
See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## License

[MIT](LICENSE)
