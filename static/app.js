/* DSA Learning Studio: app shell, routing, code viewer, run panel. */
"use strict";

const state = {
  catalog: null,
  backend: "connecting",
  done: new Set(JSON.parse(localStorage.getItem("studio.done") || "[]")),
  current: null,
  viz: null,
  job: null,
  openModules: new Set(JSON.parse(localStorage.getItem("studio.open") || '["m1"]')),
};
const hasSource = () => Boolean(state.catalog && state.catalog.sourceAvailable);
const sourceHint = () => (state.backend === "err"
  ? "Run python3 server.py locally to use the Java source and Bazel panels."
  : "Java source is optional and not installed. The README shows how to add it.");
const LESSONS = CURRICULUM.flatMap((m) => m.lessons.map((l) => ({ ...l, module: m })));
const lessonById = new Map(LESSONS.map((l) => [l.id, l]));

/* ------------------------------ boot ------------------------------ */
async function boot() {
  applyTheme(localStorage.getItem("studio.theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  document.getElementById("theme-btn").addEventListener("click", () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
  document.getElementById("search").addEventListener("input", renderSidebar);
  document.addEventListener("keydown", onKey);
  window.addEventListener("hashchange", route);
  renderSidebar();
  route();
  try {
    const res = await fetch("api/catalog");
    if (!res.ok) throw new Error(res.statusText);
    state.catalog = await res.json();
    setBackend("ok");
  } catch (err) {
    setBackend("err");
  }
  renderSidebar();
  route(true);
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("studio.theme", theme);
  document.getElementById("theme-btn").textContent = theme === "dark" ? "☀︎" : "☾";
}

function setBackend(status, text) {
  state.backend = status;
  const pill = document.getElementById("backend");
  const labels = { ok: "Backend connected", err: "Playgrounds only", busy: "Running Bazel…", connecting: "Connecting…" };
  pill.replaceChildren(h("span", { class: "dot " + (status === "ok" ? "ok" : status === "busy" ? "busy" : status === "err" ? "err" : "") }), text || labels[status]);
  if (status === "ok" && state.catalog && !hasSource() && !text) pill.lastChild.textContent = "Playgrounds ready";
  if (hasSource() && status === "ok") pill.title = `${state.catalog.counts.algorithms} source files · ${state.catalog.counts.binaries} runnable targets · ${state.catalog.counts.tests} test targets`;
}

function onKey(event) {
  const tag = (event.target.tagName || "").toLowerCase();
  if (["input", "textarea", "select"].includes(tag) || event.metaKey || event.ctrlKey || event.altKey) return;
  const p = Player.current;
  if (!p) return;
  if (event.key === "ArrowRight") { p.next(); event.preventDefault(); }
  else if (event.key === "ArrowLeft") { p.prev(); event.preventDefault(); }
  else if (event.key === " ") { if (tag === "button") return; p.toggle(); event.preventDefault(); }
  else if (event.key === "r" || event.key === "R") { p.reset(); }
}

/* ----------------------------- sidebar ----------------------------- */
function saveDone() {
  localStorage.setItem("studio.done", JSON.stringify([...state.done]));
  const total = LESSONS.length, n = LESSONS.filter((l) => state.done.has(l.id)).length;
  document.getElementById("progress-fill").style.width = (n / total) * 100 + "%";
  document.getElementById("progress-text").textContent = `${n} / ${total} lessons complete`;
}

const inPackages = (pkg, list) => list.some((p) => pkg === p || pkg.startsWith(p + "."));

function moduleFiles(mod) {
  if (!state.catalog || !mod.packages.length) return [];
  const inLessons = new Set(mod.lessons.flatMap((l) => l.files));
  return state.catalog.algorithms.filter((a) => inPackages(a.package, mod.packages) && !inLessons.has(a.id));
}

function renderSidebar() {
  saveDone();
  const side = document.getElementById("sidebar-nav");
  const q = document.getElementById("search").value.trim().toLowerCase();
  side.replaceChildren();
  if (q) {
    const lessonHits = LESSONS.filter((l) => (l.title + " " + l.summary + " " + l.module.title).toLowerCase().includes(q));
    const fileHits = state.catalog ? state.catalog.algorithms.filter((a) => (a.name + " " + a.package).toLowerCase().includes(q)).slice(0, 40) : [];
    side.append(h("div", { class: "sidebar-section" }, `Lessons (${lessonHits.length})`));
    side.append(h("ul", { class: "search-results" }, lessonHits.map((l) => h("li", null, lessonLink(l)))));
    side.append(h("div", { class: "sidebar-section" }, `Source files (${fileHits.length})`));
    side.append(h("ul", { class: "explore-list" }, fileHits.map((a) => h("li", null, h("button", { class: "lesson-link", onclick: () => (location.hash = "#file/" + a.id) }, h("span", null, a.name), h("span", { class: "tag" }, a.package.split(".").pop()))))));
    return;
  }
  side.append(h("div", { class: "sidebar-section" }, "Learning path"));
  CURRICULUM.forEach((mod, i) => {
    const done = mod.lessons.every((l) => state.done.has(l.id));
    const open = state.openModules.has(mod.id);
    const count = mod.lessons.filter((l) => state.done.has(l.id)).length;
    const wrap = h("div", { class: "module" + (open ? " open" : "") + (done ? " complete" : "") });
    wrap.append(h("button", { class: "module-head", onclick: () => toggleModule(mod.id) },
      h("span", { class: "module-num" }, done ? "✓" : String(i + 1)),
      h("span", { class: "module-title" }, mod.title),
      h("span", { class: "module-count" }, `${count}/${mod.lessons.length}`),
      h("span", { class: "chev" }, "▶")));
    const list = h("ul", { class: "lesson-list" }, mod.lessons.map((l) => h("li", null, lessonLink(l))));
    const extra = moduleFiles(mod);
    if (extra.length) {
      list.append(h("li", null, h("details", { class: "explore-list" },
        h("summary", null, `More Java source (${extra.length})`),
        h("ul", null, extra.map((a) => h("li", null, h("button", { onclick: () => (location.hash = "#file/" + a.id) }, a.name)))))));
    }
    wrap.append(list);
    side.append(wrap);
  });
  if (hasSource()) {
    const covered = CURRICULUM.flatMap((m) => m.packages);
    const rest = new Map();
    for (const a of state.catalog.algorithms) {
      if (inPackages(a.package, covered) || LESSONS.some((l) => l.files.includes(a.id))) continue;
      const key = a.categoryLabel;
      if (!rest.has(key)) rest.set(key, []);
      rest.get(key).push(a);
    }
    side.append(h("div", { class: "sidebar-section" }, "Beyond the path"));
    side.append(h("ul", { class: "explore-list" }, [...rest.entries()].sort().map(([cat, items]) =>
      h("li", null, h("details", null, h("summary", null, `${cat} (${items.length})`),
        h("ul", null, items.map((a) => h("li", null, h("button", { onclick: () => (location.hash = "#file/" + a.id) }, a.name)))))))));
  }
}

function lessonLink(l) {
  const active = state.current && state.current.id === l.id;
  return h("button", { class: "lesson-link" + (active ? " active" : "") + (state.done.has(l.id) ? " completed" : ""), onclick: () => (location.hash = "#lesson/" + l.id) },
    h("span", { class: "check" }, state.done.has(l.id) ? "✓" : ""), h("span", null, l.title), l.viz ? h("span", { class: "tag" }, "▶ viz") : null);
}

function toggleModule(id) {
  state.openModules.has(id) ? state.openModules.delete(id) : state.openModules.add(id);
  localStorage.setItem("studio.open", JSON.stringify([...state.openModules]));
  renderSidebar();
}

/* ------------------------------ routing ------------------------------ */
function route(refreshOnly) {
  const hash = decodeURIComponent(location.hash.slice(1));
  let target;
  if (hash.startsWith("file/")) target = { kind: "file", id: hash.slice(5) };
  else target = { kind: "lesson", lesson: lessonById.get(hash.replace(/^lesson\//, "")) || lessonById.get(localStorage.getItem("studio.last")) || LESSONS[0] };
  const key = target.kind === "file" ? "file:" + target.id : "lesson:" + target.lesson.id;
  if (refreshOnly === true && state.routeKey === key && target.kind === "lesson") { refreshSidePanels(); return; }
  state.routeKey = key;
  if (state.viz && state.viz.destroy) state.viz.destroy();
  state.viz = null;
  if (target.kind === "file") renderFile(target.id);
  else {
    localStorage.setItem("studio.last", target.lesson.id);
    state.openModules.add(target.lesson.module.id);
    renderLesson(target.lesson);
  }
  renderSidebar();
  document.querySelector(".workspace").scrollTop = 0;
  window.scrollTo(0, 0);
}

/* --------------------------- lesson view --------------------------- */
function oClass(o) {
  const s = o.replace(/\s/g, "");
  if (/^O\(1\)|α/.test(s) || /^O\(logn\)/.test(s)) return "o-good";
  if (/^O\(n\)\*?$|^O\(V\+E\)|^O\(n\+m\)|^O\(1\)\*/.test(s)) return "o-ok";
  if (/nlogn|ElogV|Elog|log\(\(/.test(s)) return "o-meh";
  if (/n²|2ⁿ|V²|n·W|n·m|m·n|O\(n\)$/.test(s)) return "o-bad";
  return "o-ok";
}

function renderLesson(lesson) {
  state.current = lesson;
  const ws = document.querySelector(".workspace");
  const idx = LESSONS.indexOf(lesson);
  const prev = LESSONS[idx - 1], next = LESSONS[idx + 1];
  const ex = lesson.explain;
  const doneBtn = h("button", { class: "btn" + (state.done.has(lesson.id) ? " done" : ""), onclick: () => {
    state.done.has(lesson.id) ? state.done.delete(lesson.id) : state.done.add(lesson.id);
    doneBtn.className = "btn" + (state.done.has(lesson.id) ? " done" : "");
    doneBtn.textContent = state.done.has(lesson.id) ? "✓ Completed" : "Mark complete";
    renderSidebar();
    if (state.done.has(lesson.id)) toast(next ? `Nice! Up next: ${next.title}` : "You finished the whole path! 🎉");
  } }, state.done.has(lesson.id) ? "✓ Completed" : "Mark complete");

  const head = h("section", { class: "lesson-head" },
    h("div", { class: "lesson-head-main" },
      h("div", { class: "crumbs" }, `MODULE ${CURRICULUM.indexOf(lesson.module) + 1} · ${lesson.module.title.toUpperCase()} · LESSON ${lesson.module.lessons.findIndex((l) => l.id === lesson.id) + 1} OF ${lesson.module.lessons.length}`),
      h("h1", { class: "lesson-title" }, lesson.title),
      h("p", { class: "lesson-summary" }, lesson.summary),
      h("div", { class: "chips" }, ex.complexity.slice(0, 4).map(([op, o]) => h("span", { class: "chip" }, op, h("b", { class: oClass(o) }, o))), ex.space ? h("span", { class: "chip" }, "space", h("b", null, ex.space)) : null)),
    h("div", { class: "lesson-actions" },
      prev ? h("button", { class: "btn", title: prev.title, onclick: () => (location.hash = "#lesson/" + prev.id) }, "← Prev") : null,
      doneBtn,
      next ? h("button", { class: "btn primary", title: next.title, onclick: () => (location.hash = "#lesson/" + next.id) }, "Next: " + next.title + " →") : null));

  const vizHost = h("div");
  const vizCard = h("section", { class: "card" },
    h("div", { class: "card-head" }, h("span", { class: "card-title" }, "Interactive playground"), h("span", { class: "spacer" }),
      lesson.viz === "bigo" ? null : h("span", { class: "card-sub" }, h("kbd", null, "←"), " ", h("kbd", null, "→"), " step  ", h("kbd", null, "Space"), " play  ", h("kbd", null, "R"), " reset")),
    vizHost);
  const codeCard = buildCodeCard(lesson.files);
  const concept = buildConceptCard(lesson);
  const runCard = buildRunCard(lesson.files, lesson.targets, lesson.tests);

  ws.replaceChildren(head, h("div", { class: "grid" }, h("div", { class: "col" }, vizCard, codeCard), h("div", { class: "col" }, concept, runCard)));
  if (lesson.viz && VIZ[lesson.viz]) {
    try { state.viz = VIZ[lesson.viz].mount(vizHost, lesson.vizOpts || {}); }
    catch (err) { vizHost.append(h("div", { class: "empty-state" }, "The visualizer hit an error: " + err.message)); console.error(err); }
  }
  document.title = `${lesson.title} · DSA Learning Studio`;
}

function buildConceptCard(lesson) {
  const ex = lesson.explain;
  const body = h("div", { class: "card-body concept" });
  body.append(h("h4", null, "In plain English"), h("p", { html: ex.plain }));
  if (ex.analogy) body.append(h("div", { class: "analogy" }, "💡 ", h("span", { html: ex.analogy })));
  if (ex.how) body.append(h("h4", null, "How it works"), h("ol", { style: { margin: 0, paddingLeft: "18px" } }, ex.how.map((s) => h("li", { html: s }))));
  const headRow = ex.complexityHead || ["Operation", "Big-O", "Note"];
  body.append(h("h4", null, "Time & space complexity"),
    h("table", { class: "bigo-table" }, h("tr", null, headRow.map((x) => h("th", null, x))),
      ex.complexity.map(([op, o, note]) => ex.complexityHead
        ? h("tr", null, h("td", { class: "o " + oClass(op) }, op), h("td", null, o), h("td", { class: "tnote" }, note))
        : h("tr", null, h("td", null, op), h("td", { class: "o " + oClass(o) }, o), h("td", { class: "tnote" }, note))),
      ex.space ? h("tr", null, h("td", null, "extra space"), h("td", { class: "o" }, ex.space), h("td", { class: "tnote" }, "")) : null));
  body.append(h("h4", null, "When to use it"), h("ul", null, ex.when.map((s) => h("li", { html: s }))));
  body.append(h("h4", null, "Watch out for"), h("ul", null, ex.pitfalls.map((s) => h("li", { html: s }))));
  if (lesson.course && lesson.course.length) {
    body.append(h("h4", null, "Matching course videos"), h("ul", null, lesson.course.map((c) => h("li", null, c))));
  }
  const resources = resourceList(lesson.slides, lesson.files);
  if (resources) body.append(h("h4", null, "Slides"), resources);
  return h("section", { class: "card", id: "concept-card" }, h("div", { class: "card-head" }, h("span", { class: "card-title" }, "Concept breakdown")), body);
}

function resourceList(slides, files) {
  if (!hasSource()) return null;
  const known = new Set(state.catalog.resources.map((r) => r.id));
  let list = slides.filter((s) => known.has(s));
  if (!list.length) {
    const related = new Set();
    for (const f of files) {
      const a = state.catalog.algorithms.find((x) => x.id === f);
      if (a) a.related.forEach((r) => related.add(r));
    }
    list = [...related].slice(0, 3);
  }
  if (!list.length) return null;
  return h("ul", { class: "resource-list" }, list.map((path) => {
    const ext = path.split(".").pop().toUpperCase();
    const label = path.split("/").pop().replace(/\.(pdf|key|pptx)$/i, "").replace(/_/g, " ");
    const note = ext === "KEY" ? "Keynote: downloads" : ext === "PPTX" ? "PowerPoint: downloads" : "opens in a new tab";
    return h("li", null, h("a", { href: "api/file?path=" + encodeURIComponent(path), target: "_blank", rel: "noopener", title: path + " (" + note + ")" },
      h("span", { class: "kind" }, ext), label,
      h("span", { class: "where" }, path.split("/").slice(0, -1).join("/"))));
  }));
}

/* --------------------------- code viewer --------------------------- */
const JAVA_KW = new Set("abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new null package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while var true false record yield".split(" "));

function highlightJava(src) {
  const re = /(\/\/[^\n]*)|(\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|\b(\d[\d_]*(?:\.\d+)?[fFdDlL]?)\b|(@?[A-Za-z_$][\w$]*)/g;
  let out = "", last = 0, m;
  const span = (cls, text) => text.split("\n").map((part) => `<span class="${cls}">${esc(part)}</span>`).join("\n");
  while ((m = re.exec(src))) {
    out += esc(src.slice(last, m.index));
    if (m[1] || m[2]) out += span("tk-com", m[0]);
    else if (m[3]) out += span("tk-str", m[0]);
    else if (m[4]) out += span("tk-num", m[0]);
    else if (JAVA_KW.has(m[5])) out += span("tk-kw", m[0]);
    else if (/^@|^[A-Z]/.test(m[5])) out += span("tk-ty", m[0]);
    else out += esc(m[0]);
    last = re.lastIndex;
  }
  out += esc(src.slice(last));
  return out.split("\n");
}

function buildCodeCard(files) {
  const tabs = h("div", { class: "file-tabs" });
  const pathEl = h("span", { class: "code-path" });
  const wrap = h("div", { class: "code-wrap" });
  const card = h("section", { class: "card" }, h("div", { class: "card-head" }, h("span", { class: "card-title" }, "Java source"), tabs), h("div", { class: "code-pathbar" }, pathEl), wrap);
  if (!files.length) { wrap.append(h("div", { class: "empty-state" }, "This lesson is conceptual. There is no single source file.")); return card; }
  const cache = new Map();
  async function show(path) {
    [...tabs.children].forEach((t) => t.classList.toggle("on", t.dataset.path === path));
    pathEl.textContent = path;
    if (state.backend !== "connecting" && !hasSource()) { wrap.replaceChildren(h("div", { class: "empty-state" }, sourceHint())); return; }
    wrap.replaceChildren(h("div", { class: "empty-state" }, "Loading…"));
    try {
      if (!cache.has(path)) {
        const res = await fetch("api/file?path=" + encodeURIComponent(path));
        if (!res.ok) throw new Error(res.status === 404 ? "File not found in this checkout." : res.statusText);
        cache.set(path, await res.text());
      }
      const lines = highlightJava(cache.get(path));
      wrap.replaceChildren(h("pre", { class: "code", html: lines.map((l) => `<span class="ln">${l || " "}</span>`).join("") }));
    } catch (err) {
      wrap.replaceChildren(h("div", { class: "empty-state" }, state.backend !== "connecting" && !hasSource() ? sourceHint() : "Could not load file: " + err.message));
    }
  }
  files.forEach((f) => tabs.append(h("button", { class: "file-tab", "data-path": f, onclick: () => show(f) }, f.split("/").pop())));
  card._reload = () => show(files[0]);
  card.id = "code-card";
  show(files[0]);
  return card;
}

/* ---------------------------- run panel ---------------------------- */
function resolveTargets(files, targets = [], tests = []) {
  if (!hasSource()) return { bins: targets, tests };
  const binSet = new Set(state.catalog.binaries.map((b) => b.label));
  const testSet = new Set(state.catalog.tests.map((t) => t.label));
  const bins = new Set(targets.filter((t) => binSet.has(t)));
  const ts = new Set(tests.filter((t) => testSet.has(t)));
  for (const f of files) {
    const a = state.catalog.algorithms.find((x) => x.id === f);
    if (!a) continue;
    a.targets.forEach((t) => bins.add(t));
    a.tests.forEach((t) => ts.add(t));
  }
  return { bins: [...bins], tests: [...ts] };
}

function buildRunCard(files, targets, tests) {
  const card = h("section", { class: "card", id: "run-card" });
  card._args = [files, targets, tests];
  fillRunCard(card);
  return card;
}

function fillRunCard(card) {
  const [files, targets, tests] = card._args;
  const { bins, tests: ts } = resolveTargets(files, targets, tests);
  const short = (l) => l.split(":").pop();
  const binSel = h("select", { class: "select" }, bins.map((b) => h("option", { value: b }, short(b))));
  const testSel = h("select", { class: "select" }, ts.map((t) => h("option", { value: t }, short(t))));
  const stdin = h("textarea", { class: "input", rows: 2, placeholder: "Optional stdin for the program", style: { width: "100%", marginBottom: "10px" } });
  const status = h("div", { class: "job-status" });
  const out = h("pre", { class: "console" }, h("span", { class: "dim" }, state.backend !== "connecting" && !hasSource()
    ? sourceHint()
    : "Output from Bazel appears here.\n\nTip: the first build downloads and compiles dependencies, which can take a minute. After that, runs are quick."));
  const runBtn = h("button", { class: "btn primary", disabled: !bins.length || !hasSource() || state.backend !== "ok", onclick: () => startJob({ kind: "run", target: binSel.value, input: stdin.value }, status, out, buttons) }, "▶ Run main()");
  const testBtn = h("button", { class: "btn", disabled: !ts.length || !hasSource() || state.backend !== "ok", onclick: () => startJob({ kind: "test-target", target: testSel.value }, status, out, buttons) }, "✓ Run test");
  const buttons = [runBtn, testBtn];
  card.replaceChildren(
    h("div", { class: "card-head" }, h("span", { class: "card-title" }, "Run the real code"), h("span", { class: "spacer" }), h("span", { class: "card-sub" }, "bazel run / bazel test")),
    h("div", { class: "card-body" },
      h("div", { class: "run-label" }, "Program (main method)"),
      bins.length ? h("div", { class: "run-row" }, binSel, runBtn) : h("div", { class: "note", style: { marginBottom: "10px" } }, "No runnable main() target for this topic."),
      bins.length ? stdin : null,
      h("div", { class: "run-label" }, "Unit tests"),
      ts.length ? h("div", { class: "run-row" }, testSel, testBtn) : h("div", { class: "note", style: { marginBottom: "10px" } }, "No test target for this topic yet."),
      status, out));
}

async function startJob(body, status, out, buttons) {
  buttons.forEach((b) => (b.disabled = true));
  out.replaceChildren(h("span", { class: "dim" }, "Starting…\n"));
  status.replaceChildren(h("span", { class: "dot busy" }), "Queued");
  setBackend("busy");
  try {
    const res = await fetch("api/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || res.statusText);
    const id = data.id;
    const started = Date.now();
    for (;;) {
      await new Promise((r) => setTimeout(r, 600));
      const jr = await fetch("api/job?id=" + encodeURIComponent(id));
      const job = await jr.json();
      if (!jr.ok) throw new Error(job.error || "Job lost");
      const atBottom = out.scrollTop + out.clientHeight >= out.scrollHeight - 20;
      out.replaceChildren(...colorize(job.output));
      if (atBottom) out.scrollTop = out.scrollHeight;
      const secs = Math.round((Date.now() - started) / 1000);
      if (job.status === "running" || job.status === "queued") {
        status.replaceChildren(h("span", { class: "dot busy" }), `${job.label} · running ${secs}s`);
        continue;
      }
      const ok = job.status === "passed";
      status.replaceChildren(h("span", { class: "dot " + (ok ? "ok" : "err") }), `${job.label} · ${ok ? (body.kind === "run" ? "finished" : "passed") : job.status} in ${secs}s`);
      out.scrollTop = out.scrollHeight;
      break;
    }
  } catch (err) {
    status.replaceChildren(h("span", { class: "dot err" }), "Error");
    out.append(h("span", { class: "fail" }, "\n" + err.message + "\n"));
  } finally {
    setBackend("ok");
    buttons.forEach((b) => (b.disabled = false));
  }
}

function colorize(text) {
  return text.split("\n").map((line) => {
    let cls = null;
    if (/PASSED|Build completed successfully|INFO: Found/.test(line)) cls = /PASSED|successfully/.test(line) ? "pass" : "dim";
    else if (/FAILED|ERROR|Exception|error:/.test(line)) cls = "fail";
    else if (/^(INFO|Loading|Analyzing|Computing|\$ )/.test(line)) cls = "dim";
    return h("span", { class: cls || "" }, line + "\n");
  });
}

/* ---------------------------- file view ---------------------------- */
async function renderFile(path) {
  state.current = null;
  const ws = document.querySelector(".workspace");
  const a = state.catalog ? state.catalog.algorithms.find((x) => x.id === path) : null;
  const name = path.split("/").pop().replace(/\.java$/, "");
  const head = h("section", { class: "lesson-head" }, h("div", { class: "lesson-head-main" },
    h("div", { class: "crumbs" }, "REPO EXPLORER · " + (a ? a.categoryLabel.toUpperCase() + " · " + a.package : "")),
    h("h1", { class: "lesson-title" }, name),
    h("p", { class: "lesson-summary" }, "Not part of the guided path yet. Read the code, check the slides, and run it with Bazel.")),
    h("div", { class: "lesson-actions" }, h("button", { class: "btn", onclick: () => (location.hash = "#lesson/" + (localStorage.getItem("studio.last") || LESSONS[0].id)) }, "← Back to learning path")));
  const about = h("div", { class: "card-body concept" }, h("div", { class: "muted" }, "Loading…"));
  const concept = h("section", { class: "card" }, h("div", { class: "card-head" }, h("span", { class: "card-title" }, "About this file")), about);
  ws.replaceChildren(head, h("div", { class: "grid" }, h("div", { class: "col" }, buildCodeCard([path])), h("div", { class: "col" }, concept, buildRunCard([path], [], []))));
  document.title = `${name} · DSA Learning Studio`;
  try {
    const res = await fetch("api/file?path=" + encodeURIComponent(path));
    const text = await res.text();
    const doc = (text.match(/\/\*\*?([\s\S]*?)\*\//) || [])[1];
    const cleaned = doc ? doc.split("\n").map((l) => l.replace(/^\s*\*\s?/, "")).filter((l) => !/^@author|^<p>$/.test(l.trim())).join("\n").replace(/<\/?p>/g, "").trim() : "";
    const big = [...text.matchAll(/(?:Time|Space)?\s*Complexity\s*[:\-]?\s*(O\([^)]*\)[^\n]*)/gi)].map((m) => m[0].trim()).slice(0, 4);
    about.replaceChildren(...[
      h("h4", null, "What the source says"),
      cleaned ? h("p", { style: { whiteSpace: "pre-wrap" } }, cleaned) : h("p", { class: "muted" }, "No header comment in this file."),
      big.length ? h("h4", null, "Complexity notes found in the code") : null,
      big.length ? h("ul", null, big.map((b) => h("li", null, h("code", null, b)))) : null,
      resourceList([], [path]),
    ].filter(Boolean));
  } catch {
    about.replaceChildren(h("p", { class: "muted" }, sourceHint()));
  }
}

function refreshSidePanels() {
  // catalog arrived after first render: refresh panels that depend on it
  const run = document.getElementById("run-card");
  if (run && run._args) fillRunCard(run);
  const code = document.getElementById("code-card");
  if (code && !hasSource()) code._reload();
  if (state.current) {
    const old = document.getElementById("concept-card");
    if (old) old.replaceWith(buildConceptCard(state.current));
  }
}

boot();
