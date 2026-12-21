/* Visualizer: graph algorithms (BFS, DFS, Dijkstra, Kahn's topological sort). */
"use strict";

VIZ.graph = {
  mount(host, opts = {}) {
    const PSEUDO = {
      bfs: [
        "bfs(start):                    // BreadthFirstSearch",
        "  queue.add(start); visited[start] = true",
        "  while !queue.isEmpty():",
        "    node = queue.poll()",
        "    for next in graph[node]:",
        "      if !visited[next]:",
        "        visited[next] = true",
        "        prev[next] = node",
        "        queue.add(next)",
        "  // walk prev[] back from end to get the path",
      ],
      dfs: [
        "dfs(at):                       // DepthFirstSearch",
        "  if visited[at]: return",
        "  visited[at] = true",
        "  count++",
        "  for next in graph[at]:",
        "    dfs(next)",
        "  // return: backtrack to the caller",
      ],
      dijkstra: [
        "dijkstra(start):               // Dijkstra (eager)",
        "  dist[] = ∞; dist[start] = 0",
        "  ipq.insert(start, 0)",
        "  while !ipq.isEmpty():",
        "    node = ipq.pollMinKeyIndex()",
        "    visited[node] = true",
        "    for edge (node → to, w) in graph[node]:",
        "      if visited[to]: continue",
        "      newDist = dist[node] + w",
        "      if newDist < dist[to]:",
        "        prev[to] = node; dist[to] = newDist",
        "        ipq.insert or decreaseKey(to, newDist)",
      ],
      topo: [
        "kahns(graph):                  // Kahn's algorithm",
        "  inDegree[v] = # incoming edges for each v",
        "  queue = all v with inDegree[v] == 0",
        "  while !queue.isEmpty():",
        "    at = queue.poll()",
        "    order.add(at)",
        "    for to in graph[at]:",
        "      inDegree[to]--",
        "      if inDegree[to] == 0: queue.add(to)",
        "  if order.size != n: graph has a cycle",
      ],
    };
    const PRESETS = {
      bfs: { directed: false, weighted: false, start: 0, end: 8, text: "0 1\n0 2\n1 3\n2 3\n2 4\n3 5\n4 6\n5 7\n6 7\n7 8\n4 9", pos: { 0: [0, 0.5], 1: [0.18, 0.15], 2: [0.18, 0.85], 3: [0.42, 0.4], 4: [0.45, 0.95], 5: [0.62, 0.2], 6: [0.68, 0.85], 7: [0.82, 0.5], 8: [1, 0.3], 9: [0.3, 1] } },
      dfs: { directed: false, weighted: false, start: 0, text: "0 1\n0 9\n1 8\n9 8\n8 7\n7 10\n7 11\n10 11\n7 6\n6 5\n5 3\n3 2\n3 4\n6 3", pos: { 0: [0, 0.4], 1: [0.15, 0.05], 9: [0.15, 0.75], 8: [0.35, 0.4], 7: [0.55, 0.4], 10: [0.7, 0.05], 11: [0.72, 0.75], 6: [0.55, 0.95], 5: [0.35, 1], 3: [0.82, 0.95], 2: [1, 0.7], 4: [1, 1] } },
      dijkstra: { directed: true, weighted: true, start: 0, text: "0 1 4\n0 2 1\n2 1 2\n1 3 1\n2 3 5\n3 4 3\n1 4 7\n4 5 2\n3 5 6", pos: { 0: [0, 0.5], 1: [0.3, 0.05], 2: [0.3, 0.95], 3: [0.6, 0.5], 4: [0.8, 0.05], 5: [1, 0.6] } },
      topo: { directed: true, weighted: false, start: 0, text: "0 2\n0 3\n0 6\n1 4\n2 6\n3 1\n3 4\n5 3\n5 4\n6 4\n7 5", pos: { 7: [0, 0.2], 5: [0.2, 0.3], 0: [0, 0.8], 3: [0.45, 0.45], 2: [0.3, 0.95], 6: [0.6, 0.95], 1: [0.7, 0.15], 4: [1, 0.6] } },
    };
    let algo = opts.algo || "bfs";
    let graph; // { ids, edges, adj, directed, weighted, pos }

    const player = new Player(host, { render, pseudo: PSEUDO[algo], pseudoTitle: name(algo) });
    const edgesIn = h("textarea", { class: "input", rows: 3, spellcheck: "false", style: { width: "220px" }, title: "One edge per line: from to [weight]" });
    const startIn = numInput("0"), endIn = numInput("8");
    const dirChk = h("input", { type: "checkbox" });
    const algoSeg = seg([["bfs", "BFS"], ["dfs", "DFS"], ["dijkstra", "Dijkstra"], ["topo", "Topological sort"]], algo, (a) => { algo = a; loadPreset(); });
    player.toolbar.append(algoSeg, h("span", { class: "sep" }),
      h("label", { class: "field", title: "One edge per line: from to [weight]" }, "edges", edgesIn),
      h("div", { style: { display: "flex", flexDirection: "column", gap: "6px" } },
        h("div", { style: { display: "flex", gap: "8px" } }, h("label", { class: "field" }, "start", startIn), h("label", { class: "field endf" }, "end", endIn)),
        h("div", { style: { display: "flex", gap: "8px", alignItems: "center" } }, h("label", { class: "field" }, dirChk, "directed"),
          btn("Run ▶", () => run(), "primary"), btn("Preset", () => loadPreset()))));

    function name(a) { return { bfs: "Breadth-first search", dfs: "Depth-first search", dijkstra: "Dijkstra's shortest path", topo: "Topological sort (Kahn)" }[a]; }

    function parseGraph() {
      const weighted = algo === "dijkstra";
      const directed = algo === "topo" || dirChk.checked;
      const edges = [];
      for (const raw of edgesIn.value.split(/[\n,;]+/)) {
        const line = raw.trim(); if (!line) continue;
        const parts = line.split(/[\s\-:>]+/).filter(Boolean).map(Number);
        if (parts.length < 2 || parts.some((x) => !Number.isInteger(x)) || parts[0] < 0 || parts[1] < 0 || parts[0] > 30 || parts[1] > 30) { toast(`Can't read edge "${line}". Use: from to [weight]`); return null; }
        const w = parts[2] ?? 1;
        if (weighted && w < 0) { toast("Dijkstra needs non-negative weights"); return null; }
        edges.push({ u: parts[0], v: parts[1], w });
      }
      if (!edges.length) { toast("Add at least one edge"); return null; }
      const ids = [...new Set(edges.flatMap((e) => [e.u, e.v]))].sort((a, b) => a - b);
      const adj = new Map(ids.map((id) => [id, []]));
      for (const e of edges) {
        adj.get(e.u).push({ to: e.v, w: e.w });
        if (!directed) adj.get(e.v).push({ to: e.u, w: e.w });
      }
      return { ids, edges, adj, directed, weighted };
    }
    function loadPreset() {
      const p = PRESETS[algo];
      edgesIn.value = p.text;
      startIn.value = p.start;
      endIn.value = p.end ?? "";
      dirChk.checked = p.directed;
      dirChk.disabled = algo === "topo";
      endIn.parentElement.style.display = algo === "bfs" ? "" : "none";
      startIn.parentElement.style.display = algo === "topo" ? "none" : "";
      algoSeg.set(algo);
      player.setPseudo(PSEUDO[algo], name(algo));
      run(p.pos);
    }
    const ek = (u, v) => (graph.directed ? `${u}-${v}` : [u, v].sort((a, b) => a - b).join("-"));

    function run(presetPos) {
      const g = parseGraph(); if (!g) return;
      graph = g;
      const auto = layoutGraph(g.ids, g.edges);
      graph.pos = g.ids.map((id) => {
        const p = presetPos && presetPos[id] ? { x: presetPos[id][0], y: presetPos[id][1] } : auto.get(id);
        return { id, x: p.x, y: p.y };
      });
      if (presetPos && g.ids.some((id) => !presetPos[id])) graph.pos = g.ids.map((id) => ({ id, ...auto.get(id) }));
      const start = Number(startIn.value);
      if (algo !== "topo" && !g.adj.has(start)) { toast(`Start node ${startIn.value} is not in the graph`); return; }
      player.setPseudo(PSEUDO[algo], name(algo));
      const frames = { bfs, dfs, dijkstra, topo }[algo](start);
      player.load(frames);
    }

    function base(nodeCls, edgeCls, extra) {
      return { nodeCls: { ...nodeCls }, edgeCls: { ...edgeCls }, ...clone(extra) };
    }

    function bfs(start) {
      const end = Number(endIn.value);
      const visited = new Set([start]);
      const prev = {};
      const queue = [start];
      const order = [];
      const nodeCls = { [start]: "pointer" }, edgeCls = {};
      const frames = [];
      const F = (msg, line, vars = {}, extra = {}) => frames.push({ state: base(nodeCls, edgeCls, { panel: "queue", ds: queue.slice(), order: order.slice(), ...extra }), msg, line, vars: { ...vars } });
      F(`Start at <b>${start}</b>: mark it visited and put it in the <b>queue</b>. BFS explores in rings: all nodes 1 edge away, then 2, …`, 1, { node: "–" });
      const layer = { [start]: 0 };
      while (queue.length) {
        const node = queue.shift();
        order.push(node);
        nodeCls[node] = "active";
        F(`Dequeue <b>${node}</b> (distance ${layer[node]} from start). Look at its neighbours.`, [2, 3], { node });
        for (const { to } of graph.adj.get(node)) {
          if (!visited.has(to)) {
            visited.add(to); prev[to] = node; queue.push(to); layer[to] = layer[node] + 1;
            nodeCls[to] = "pointer"; edgeCls[ek(node, to)] = "done";
            F(`${to} is new: mark visited, set prev[${to}] = ${node}, enqueue it.`, [5, 6, 7, 8], { node, next: to });
          } else {
            const old = edgeCls[ek(node, to)];
            if (!old) edgeCls[ek(node, to)] = "compare";
            F(`${to} was already visited, skip.`, [4, 5], { node, next: to });
            if (!old) delete edgeCls[ek(node, to)];
          }
        }
        nodeCls[node] = "done";
      }
      // path
      if (graph.adj.has(end) && visited.has(end)) {
        const path = [];
        for (let at = end; at !== undefined; at = prev[at]) path.unshift(at);
        const pc = {}, pe = {};
        path.forEach((n, i) => { pc[n] = "active"; if (i) pe[ek(path[i - 1], n)] = "active"; });
        Object.assign(nodeCls, pc);
        for (const k of Object.keys(edgeCls)) if (!pe[k]) edgeCls[k] = "dim";
        Object.assign(edgeCls, pe);
        F(`Queue empty: done. Following prev[] back from ${end} gives the <b>shortest path</b> (fewest edges): ${path.join(" → ")}. Highlighted edges form the BFS tree.`, 9, {}, { path });
      } else {
        F(`Queue empty: done. Visit order: ${order.join(", ")}.${graph.adj.has(end) ? ` ${end} is unreachable from ${start}.` : ""}`, 9);
      }
      return frames;
    }

    function dfs(start) {
      const visited = new Set();
      const stack = [];
      const order = [];
      const nodeCls = {}, edgeCls = {};
      const frames = [];
      const F = (msg, line, vars = {}) => frames.push({ state: base(nodeCls, edgeCls, { panel: "stack", ds: stack.slice(), order: order.slice() }), msg, line, vars: { count: order.length, depth: stack.length, ...vars } });
      (function go(at, from) {
        if (visited.has(at)) {
          const k = ek(from, at); const old = edgeCls[k];
          if (!old) edgeCls[k] = "compare";
          F(`dfs(${at}): already visited, return immediately.`, 1, { at });
          if (!old) delete edgeCls[k];
          return;
        }
        visited.add(at); order.push(at); stack.push(at);
        nodeCls[at] = "active";
        if (from !== undefined) edgeCls[ek(from, at)] = "done";
        F(`dfs(${at}): mark visited. Go <b>as deep as possible</b> before backtracking. The call stack is shown on the right.`, [2, 3], { at });
        nodeCls[at] = "pointer";
        for (const { to } of graph.adj.get(at)) {
          if (visited.has(to) && from === to && !graph.directed) continue;
          go(to, at);
          nodeCls[at] = "active";
          F(`Back in dfs(${at}), continue with its remaining neighbours.`, [4, 5], { at });
          nodeCls[at] = "pointer";
        }
        stack.pop();
        nodeCls[at] = "done";
        F(`dfs(${at}) has no unvisited neighbours left: <b>backtrack</b>.`, 6, { at });
      })(start);
      F(`DFS finished: visited ${order.length} node(s) in order ${order.join(", ")}. Highlighted edges form the DFS tree.`, 6);
      return frames;
    }

    function dijkstra(start) {
      const dist = Object.fromEntries(graph.ids.map((id) => [id, Infinity]));
      const prev = {};
      const visited = new Set();
      dist[start] = 0;
      const pq = new Map([[start, 0]]);
      const nodeCls = { [start]: "pointer" }, edgeCls = {};
      const frames = [];
      const sub = () => Object.fromEntries(graph.ids.map((id) => [id, dist[id] === Infinity ? "∞" : dist[id]]));
      const F = (msg, line, vars = {}, extra = {}) => frames.push({
        state: base(nodeCls, edgeCls, { panel: "pq", ds: [...pq.entries()].sort((a, b) => a[1] - b[1]).map(([n, d]) => `${n}:${d}`), sub: sub(), table: { dist: { ...dist }, prev: { ...prev } }, ...extra }),
        msg, line, vars,
      });
      F(`Every distance starts at ∞, except dist[${start}] = 0. The <b>priority queue</b> always hands us the closest unvisited node.`, [1, 2]);
      while (pq.size) {
        const [node] = [...pq.entries()].sort((a, b) => a[1] - b[1])[0];
        pq.delete(node);
        visited.add(node);
        nodeCls[node] = "active";
        F(`Poll the smallest: <b>${node}</b> with dist ${dist[node]}. That distance is now <b>final</b>, because with non-negative weights nothing can beat it.`, [3, 4, 5], { node }, { focus: node });
        for (const { to, w } of graph.adj.get(node)) {
          const k = ek(node, to);
          if (visited.has(to)) { F(`Edge ${node}→${to}: ${to} already finalised, skip.`, 7, { node, to }, { focus: node }); continue; }
          const nd = dist[node] + w;
          const old = edgeCls[k];
          edgeCls[k] = "compare";
          if (nd < dist[to]) {
            const was = dist[to];
            // the previous tree edge into `to` is no longer best
            if (prev[to] !== undefined) edgeCls[ek(prev[to], to)] = "";
            dist[to] = nd; prev[to] = node; pq.set(to, nd);
            nodeCls[to] = "pointer";
            edgeCls[k] = "done";
            F(`Edge ${node}→${to} (w=${w}): ${dist[node]} + ${w} = ${nd} &lt; ${was === Infinity ? "∞" : was}. <b>Relax</b>: dist[${to}] = ${nd}, prev[${to}] = ${node}.`, [8, 9, 10, 11], { node, to, newDist: nd }, { focus: to });
          } else {
            F(`Edge ${node}→${to} (w=${w}): ${dist[node]} + ${w} = ${nd} ≥ ${dist[to]}. No improvement.`, [8, 9], { node, to, newDist: nd }, { focus: to });
            edgeCls[k] = old || "";
          }
        }
        nodeCls[node] = "done";
      }
      const parts = graph.ids.filter((id) => dist[id] !== Infinity).map((id) => `${id}: ${dist[id]}`);
      F(`All reachable nodes finalised. Shortest distances from ${start} are ${parts.join(", ")}. Green edges form the shortest-path tree.`, 3);
      return frames;
    }

    function topo() {
      const indeg = Object.fromEntries(graph.ids.map((id) => [id, 0]));
      for (const e of graph.edges) indeg[e.v]++;
      const queue = graph.ids.filter((id) => indeg[id] === 0);
      const order = [];
      const nodeCls = Object.fromEntries(queue.map((q) => [q, "pointer"])), edgeCls = {};
      const frames = [];
      const F = (msg, line, vars = {}) => frames.push({ state: base(nodeCls, edgeCls, { panel: "queue", ds: queue.slice(), order: order.slice(), sub: Object.fromEntries(graph.ids.map((id) => [id, "in:" + indeg[id]])), table: { inDegree: { ...indeg } } }), msg, line, vars });
      F(`Count each node's incoming edges (in-degree, shown above each node). Nodes with in-degree 0 have no prerequisites, so queue them: [${queue.join(", ")}].`, [1, 2]);
      while (queue.length) {
        const at = queue.shift();
        order.push(at);
        nodeCls[at] = "active";
        F(`Take <b>${at}</b> off the queue and append it to the order. Then "remove" its outgoing edges.`, [3, 4, 5], { at });
        for (const { to } of graph.adj.get(at)) {
          indeg[to]--;
          edgeCls[`${at}-${to}`] = "done";
          if (indeg[to] === 0) { queue.push(to); nodeCls[to] = "pointer"; F(`inDegree[${to}] drops to 0: all its prerequisites are done, so enqueue it.`, [7, 8], { at, to }); }
          else F(`inDegree[${to}] → ${indeg[to]}. It still has unmet prerequisites.`, 7, { at, to });
        }
        nodeCls[at] = "done";
      }
      const cyc = order.length !== graph.ids.length;
      F(cyc ? `Only ${order.length} of ${graph.ids.length} nodes were ordered, so the graph has a <b>cycle</b> and no topological order exists.` : `Topological order: <b>${order.join(" → ")}</b>. Every edge points forward in this order.`, 9);
      return frames;
    }

    function render(f, stage) {
      const s = f.state;
      const svg = renderGraph(graph.pos, graph.edges, { directed: graph.directed, weighted: graph.weighted, nodeCls: s.nodeCls, edgeCls: s.edgeCls, sub: s.sub || {}, width: 620, height: 380 });
      const side = h("div", { style: { display: "flex", flexWrap: "wrap", gap: "16px 32px", alignItems: "flex-start" } });
      const panelName = { queue: "queue (front → back)", stack: "call stack (bottom → top)", pq: "priority queue (node:dist, smallest first)" }[s.panel];
      side.append(labeled(panelName, h("div", { class: "ds-list" }, s.ds.length ? s.ds.map((x, i) => h("span", { class: "ds-item" + ((s.panel === "stack" ? i === s.ds.length - 1 : i === 0) ? " active" : "") }, String(x))) : h("span", { class: "ds-empty" }, "empty"))));
      if (s.order) side.append(labeled(algo === "topo" ? "topological order" : "visit order", h("div", { class: "ds-list" }, s.order.length ? s.order.map((x) => h("span", { class: "ds-item" }, String(x))) : h("span", { class: "ds-empty" }, "—"))));
      if (s.table) {
        const keys = Object.keys(s.table);
        const t = h("table", { class: "mini-table" }, h("tr", null, h("th", null, "node"), graph.ids.map((id) => h("th", null, String(id)))));
        for (const k of keys) {
          t.append(h("tr", null, h("th", null, k), graph.ids.map((id) => {
            const v = s.table[k][id];
            const cls = s.nodeCls[id] === "done" ? "done" : id === s.focus ? "active" : "";
            return h("td", { class: cls }, v === undefined ? "–" : v === Infinity ? "∞" : String(v));
          })));
        }
        side.append(labeled("table", h("div", { style: { overflowX: "auto" } }, t)));
      }
      stage.append(h("div", { class: "two-col" }, svg, side));
      stage.append(legend([["pointer", "discovered / in queue"], ["active", "current"], ["done", "finished"], ["compare", "edge being checked"]]));
    }

    player.onReset = () => run(PRESETS[algo] && edgesIn.value === PRESETS[algo].text ? PRESETS[algo].pos : null);
    loadPreset();
    return player;
  },
};
