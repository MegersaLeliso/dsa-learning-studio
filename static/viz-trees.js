/* Visualizers: binary search tree, binary heap, union find. */
"use strict";

/* ========================== Binary search tree ========================== */
VIZ.bst = {
  mount(host) {
    const PSEUDO = [
      "insert(node, v):               // BinarySearchTree",
      "  if node == null: return new Node(v)",
      "  if v < node.data: node.left  = insert(node.left, v)",
      "  else:             node.right = insert(node.right, v)",
      "",
      "remove(node, v):",
      "  find node: go left if v < data, right if v > data",
      "  if node.left == null:  return node.right",
      "  if node.right == null: return node.left",
      "  succ = findMin(node.right)  // leftmost of right",
      "  node.data = succ.data",
      "  node.right = remove(node.right, succ.data)",
      "",
      "contains(node, v): same walk as insert",
      "",
      "preorder(n):   VISIT(n), pre(n.left), pre(n.right)",
      "inorder(n):    in(n.left), VISIT(n), in(n.right)",
      "postorder(n):  post(n.left), post(n.right), VISIT(n)",
      "levelorder:    BFS using a queue",
    ];
    let root, nextId;
    const player = new Player(host, { render, pseudo: PSEUDO });
    const valIn = numInput("40");
    const listIn = numInput("50 30 70 20 40 60 80 35", "wide");
    player.toolbar.append(
      h("label", { class: "field" }, "value", valIn),
      btn("insert", () => insert(), "primary"), btn("remove", () => remove()), btn("contains", () => contains()),
      h("span", { class: "sep" }),
      btn("Pre-order", () => traverse("pre")), btn("In-order", () => traverse("in")), btn("Post-order", () => traverse("post")), btn("Level-order", () => traverse("level")),
      h("span", { class: "sep" }),
      h("label", { class: "field" }, "build from", listIn), btn("Build", () => build()), btn("Random", () => { listIn.value = randomInts(9, 1, 99).join(" "); build(); }));
    onEnter(valIn, insert);
    onEnter(listIn, build);

    const node = (v) => ({ id: nextId++, v, left: null, right: null });
    const size = (n) => (n ? 1 + size(n.left) + size(n.right) : 0);
    const height = (n) => (n ? 1 + Math.max(height(n.left), height(n.right)) : 0);
    const fr = (msg, line, extra = {}, vars = {}) => ({ state: { tree: clone(root), ...extra }, msg, line, vars: { size: size(root), height: height(root), ...vars } });
    const readVal = () => { const v = parseNumbers(valIn.value, { limit: 1 }); if (!v || !v.length) { toast("Enter a whole number"); return null; } return v[0]; };

    function insertSilently(v) {
      if (!root) { root = node(v); return; }
      let cur = root;
      for (;;) {
        if (v === cur.v) return;
        const side = v < cur.v ? "left" : "right";
        if (!cur[side]) { cur[side] = node(v); return; }
        cur = cur[side];
      }
    }
    function insert(val) {
      const v = val ?? readVal(); if (v === null) return;
      const frames = [];
      if (!root) {
        root = node(v);
        frames.push(fr(`<b>insert(${v})</b>: the tree is empty, so ${v} becomes the root.`, [0, 1], { hl: { [root.id]: "active" } }));
        player.append(frames); return;
      }
      let cur = root, depth = 0;
      for (;;) {
        if (v === cur.v) {
          frames.push(fr(`${v} is already in the tree. This BST ignores duplicates.`, 0, { hl: { [cur.id]: "done" } }));
          break;
        }
        const side = v < cur.v ? "left" : "right";
        frames.push(fr(`Compare ${v} with ${cur.v}: ${v} ${v < cur.v ? "&lt;" : "&gt;"} ${cur.v}, so go <b>${side}</b>.`, v < cur.v ? 2 : 3, { hl: { [cur.id]: "compare" } }, { depth }));
        if (!cur[side]) {
          cur[side] = node(v);
          frames.push(fr(`Found an empty spot: attach ${v} as the ${side} child of ${cur.v}. The cost is O(height).`, 1, { hl: { [cur[side].id]: "active" } }, { depth: depth + 1 }));
          break;
        }
        cur = cur[side];
        depth++;
      }
      player.append(frames);
      valIn.value = String(Math.floor(Math.random() * 99) + 1);
    }
    function contains() {
      const v = readVal(); if (v === null) return;
      const frames = [];
      let cur = root;
      while (cur) {
        if (v === cur.v) { frames.push(fr(`Found <b>${v}</b>! We only looked down one path, not at every node.`, 13, { hl: { [cur.id]: "done" } })); player.append(frames); return; }
        frames.push(fr(`${v} ${v < cur.v ? "&lt;" : "&gt;"} ${cur.v}, so go ${v < cur.v ? "left" : "right"}.`, 13, { hl: { [cur.id]: "compare" } }));
        cur = v < cur.v ? cur.left : cur.right;
      }
      frames.push(fr(`Fell off the tree (null): <b>${v} is not present</b>.`, 13));
      player.append(frames);
    }
    function remove() {
      const v = readVal(); if (v === null) return;
      const frames = [];
      let parent = null, cur = root;
      while (cur && cur.v !== v) {
        frames.push(fr(`<b>remove(${v})</b>: ${v} ${v < cur.v ? "&lt;" : "&gt;"} ${cur.v}, so go ${v < cur.v ? "left" : "right"}.`, 6, { hl: { [cur.id]: "compare" } }));
        parent = cur;
        cur = v < cur.v ? cur.left : cur.right;
      }
      if (!cur) { frames.push(fr(`${v} is not in the tree, so there's nothing to remove.`, 6)); player.append(frames); return; }
      const replace = (child) => {
        if (!parent) root = child;
        else if (parent.left === cur) parent.left = child;
        else parent.right = child;
      };
      if (!cur.left || !cur.right) {
        const child = cur.left || cur.right;
        const kind = !cur.left && !cur.right ? "a <b>leaf</b>, so just delete it" : `has <b>one child</b> (${child.v}), so the child takes its place`;
        frames.push(fr(`Found ${v}. It ${kind}.`, cur.left ? 8 : 7, { hl: { [cur.id]: "active", ...(child ? { [child.id]: "pointer" } : {}) } }));
        replace(child);
        frames.push(fr(`Removed ${v}. The BST ordering still holds.`, cur.left ? 8 : 7, child ? { hl: { [child.id]: "done" } } : {}));
        player.append(frames); return;
      }
      frames.push(fr(`Found ${v}. It has <b>two children</b>. Replace it with its <b>successor</b>, the smallest value in the right subtree.`, 9, { hl: { [cur.id]: "active" } }));
      let sp = cur, s = cur.right;
      frames.push(fr(`Step into the right subtree (${s.v})…`, 9, { hl: { [cur.id]: "active", [s.id]: "compare" } }));
      while (s.left) {
        sp = s; s = s.left;
        frames.push(fr(`…keep going left (${s.v})…`, 9, { hl: { [cur.id]: "active", [s.id]: "compare" } }));
      }
      frames.push(fr(`Successor is <b>${s.v}</b>. Copy its value into the node being removed.`, 10, { hl: { [cur.id]: "active", [s.id]: "pointer" } }));
      cur.v = s.v;
      if (sp === cur) sp.right = s.right; else sp.left = s.right;
      frames.push(fr(`Then delete the old successor node (it has at most one right child). Done.`, 11, { hl: { [cur.id]: "done" } }));
      player.append(frames);
    }
    function traverse(kind) {
      if (!root) { toast("Tree is empty"); return; }
      const out = [];
      const frames = [];
      const line = { pre: 15, in: 16, post: 17, level: 18 }[kind];
      const name = { pre: "Pre-order", in: "In-order", post: "Post-order", level: "Level-order" }[kind];
      const visited = new Set();
      const visit = (n) => {
        out.push(n.v);
        visited.add(n.id);
        const hl = {};
        visited.forEach((id) => (hl[id] = "done"));
        hl[n.id] = "active";
        frames.push(fr(`${name}: visit <b>${n.v}</b>.`, line, { hl, out: out.slice() }));
      };
      if (kind === "level") {
        const q = [root];
        while (q.length) {
          const n = q.shift();
          visit(n);
          if (n.left) q.push(n.left);
          if (n.right) q.push(n.right);
        }
      } else {
        (function walk(n) {
          if (!n) return;
          if (kind === "pre") visit(n);
          walk(n.left);
          if (kind === "in") visit(n);
          walk(n.right);
          if (kind === "post") visit(n);
        })(root);
      }
      const extra = kind === "in" ? " Notice that in-order on a BST gives <b>sorted order</b>." : "";
      frames.push(fr(`${name} complete: [${out.join(", ")}].${extra}`, line, { out }));
      player.append(frames);
    }
    function build() {
      const values = parseNumbers(listIn.value, { limit: 20 });
      if (!values) { toast("Enter numbers separated by spaces"); return; }
      nextId = 0; root = null;
      values.forEach(insertSilently);
      player.load([fr(`Built a BST by inserting ${values.join(", ")} in that order. Try inserting sorted input like 1 2 3 4 5 to see it degenerate into a linked list (height = n).`, null)]);
    }
    function render(f, stage) {
      const { tree, hl = {}, out } = f.state;
      const decorate = (n) => { if (!n) return; n.cls = hl[n.id] || ""; decorate(n.left); decorate(n.right); };
      decorate(tree);
      stage.append(renderBinaryTree(tree));
      if (out) stage.append(labeled("visit order", h("div", { class: "ds-list" }, out.map((v, i) => h("span", { class: "ds-item" + (i === out.length - 1 ? " active" : "") }, String(v))))));
      stage.append(legend([["compare", "compared on the way down"], ["active", "current"], ["done", "visited / found"], ["pointer", "successor / child"]]));
    }
    player.onReset = build;
    build();
    return player;
  },
};

/* ============================== Binary heap ============================== */
VIZ.heap = {
  mount(host) {
    const PSEUDO = [
      "add(elem):                     // BinaryHeap (min)",
      "  heap.add(elem)               // append at the end",
      "  swim(size - 1)",
      "swim(k):",
      "  parent = (k - 1) / 2",
      "  while k > 0 and heap[k] < heap[parent]:",
      "    swap(parent, k)",
      "    k = parent; parent = (k - 1) / 2",
      "",
      "poll():                        // removeAt(0)",
      "  swap(0, size - 1); remove last",
      "  sink(0)",
      "sink(k):",
      "  left = 2k + 1, right = 2k + 2",
      "  smallest = right < size && heap[right] < heap[left]",
      "             ? right : left",
      "  if left >= size or heap[k] <= heap[smallest]: stop",
      "  swap(smallest, k); k = smallest",
      "",
      "heapify(arr): for i = n/2 - 1 down to 0: sink(i)",
    ];
    let heap;
    const player = new Player(host, { render, pseudo: PSEUDO });
    const valIn = numInput("3");
    const listIn = numInput("9 4 7 1 8 2 6 3 5", "wide");
    player.toolbar.append(
      h("label", { class: "field" }, "value", valIn), btn("add", () => add(), "primary"), btn("poll (remove min)", () => poll()), btn("peek", () => peek()),
      h("span", { class: "sep" }),
      h("label", { class: "field" }, "array", listIn), btn("Heapify", () => heapify()), btn("Random", () => { listIn.value = randomInts(10, 1, 50).join(" "); heapify(); }));
    onEnter(valIn, add);
    onEnter(listIn, heapify);

    const fr = (msg, line, hl = {}, vars = {}, extra = {}) => ({ state: { heap: heap.slice(), hl, ...extra }, msg, line, vars: { size: heap.length, ...vars } });
    const swap = (i, j) => { [heap[i], heap[j]] = [heap[j], heap[i]]; };

    function swim(frames, k) {
      let parent = Math.floor((k - 1) / 2);
      while (k > 0 && heap[k] < heap[parent]) {
        frames.push(fr(`heap[${k}] = ${heap[k]} &lt; parent heap[${parent}] = ${heap[parent]}. That breaks the heap property, so swap them.`, [5, 6], { [k]: "active", [parent]: "compare" }, { k, parent }));
        swap(parent, k);
        k = parent;
        parent = Math.floor((k - 1) / 2);
        frames.push(fr(`Swapped. Keep swimming up from index ${k}.`, 7, { [k]: "active" }, { k, parent: k > 0 ? parent : "–" }));
      }
      if (k > 0) frames.push(fr(`${heap[k]} ≥ parent ${heap[parent]}: the heap property holds, so stop.`, 5, { [k]: "done", [parent]: "done" }, { k, parent }));
      else frames.push(fr(`Reached the root. ${heap[0]} is the new minimum.`, 5, { 0: "done" }, { k }));
    }
    function sink(frames, k, phase = "") {
      for (;;) {
        const left = 2 * k + 1, right = 2 * k + 2;
        if (left >= heap.length) { frames.push(fr(`${phase}Index ${k} has no children, so stop.`, 16, { [k]: "done" }, { k })); return; }
        let smallest = left;
        if (right < heap.length && heap[right] < heap[left]) smallest = right;
        const hlc = { [k]: "active", [left]: "compare" };
        if (right < heap.length) hlc[right] = "compare";
        frames.push(fr(`${phase}Children of ${heap[k]} are ${heap[left]}${right < heap.length ? " and " + heap[right] : ""}. The smaller child is <b>${heap[smallest]}</b>.`, [13, 14, 15], hlc, { k, left, right: right < heap.length ? right : "–", smallest }));
        if (heap[k] <= heap[smallest]) { frames.push(fr(`${phase}${heap[k]} ≤ ${heap[smallest]}: the heap property holds, so stop sinking.`, 16, { [k]: "done" }, { k })); return; }
        swap(smallest, k);
        frames.push(fr(`${phase}Swap ${heap[smallest]} down and ${heap[k]} up.`, 17, { [smallest]: "active", [k]: "pointer" }, { k: smallest }));
        k = smallest;
      }
    }
    function add() {
      const v = parseNumbers(valIn.value, { limit: 1 }); if (!v || !v.length) { toast("Enter a whole number"); return; }
      if (heap.length >= 31) { toast("Heap is full for this view (31 nodes)"); return; }
      heap.push(v[0]);
      const frames = [fr(`<b>add(${v[0]})</b>: append at the next free spot (index ${heap.length - 1}) so the tree stays <b>complete</b>.`, [0, 1], { [heap.length - 1]: "active" })];
      swim(frames, heap.length - 1);
      player.append(frames);
      valIn.value = String(Math.floor(Math.random() * 50) + 1);
    }
    function poll() {
      if (!heap.length) { player.append([fr("The heap is empty, so poll() returns null.", 9)]); return; }
      const min = heap[0];
      const frames = [fr(`<b>poll()</b>: the minimum is always at the root: <b>${min}</b>.`, 9, { 0: "active" })];
      if (heap.length === 1) { heap.pop(); frames.push(fr(`Removed ${min}; the heap is now empty.`, 10, {}, {}, { polled: min })); player.append(frames); return; }
      frames.push(fr(`Swap the root with the last element (${heap[heap.length - 1]}), then remove the last slot. Removing at the end is O(1).`, 10, { 0: "active", [heap.length - 1]: "compare" }));
      swap(0, heap.length - 1);
      heap.pop();
      frames.push(fr(`Removed ${min}. Now ${heap[0]} sits at the root and may be too big, so <b>sink</b> it.`, 11, { 0: "active" }, {}, { polled: min }));
      sink(frames, 0);
      player.append(frames);
    }
    function peek() {
      if (!heap.length) { player.append([fr("The heap is empty.", 9)]); return; }
      player.append([fr(`<b>peek()</b> = ${heap[0]}. The minimum is always at index 0, so this is O(1).`, 9, { 0: "pointer" })]);
    }
    function heapify() {
      const values = parseNumbers(listIn.value, { limit: 31 });
      if (!values || !values.length) { toast("Enter numbers separated by spaces"); return; }
      heap = values.slice();
      const frames = [fr(`Start with the raw array. It's a complete tree but <b>not</b> a heap yet. Heapify sinks every non-leaf, from the bottom up: O(n) total.`, 19)];
      for (let i = Math.floor(heap.length / 2) - 1; i >= 0; i--) {
        frames.push(fr(`Heapify: sink index ${i} (${heap[i]}).`, 19, { [i]: "active" }, { i }));
        sink(frames, i, `[i=${i}] `);
      }
      frames.push(fr(`Done: every parent ≤ its children. Min = ${heap[0]}.`, 19, Object.fromEntries(heap.map((_, i) => [i, "done"]))));
      player.load(frames);
    }
    function render(f, stage) {
      const { heap: arr, hl, polled } = f.state;
      const build = (i) => (i < arr.length ? { v: arr[i], cls: hl[i] || "", label: i === 0 ? "min" : "", sub: i, left: build(2 * i + 1), right: build(2 * i + 2) } : null);
      stage.append(h("div", { class: "two-col" },
        labeled("tree view (array index under each node)", renderBinaryTree(build(0), { emptyText: "Empty heap", gapX: 44 })),
        h("div", null,
          labeled("array view", renderCells(arr.map((v, i) => ({ v, cls: hl[i] || "" })), { small: true })),
          h("div", { class: "note", style: { marginTop: "14px" } }, "For node i: parent = (i − 1) / 2, left = 2i + 1, right = 2i + 2. No pointers are needed because the tree is stored in an array."),
          polled !== undefined ? h("div", { class: "note", style: { marginTop: "10px" } }, `poll() returned ${polled}`) : null)));
      stage.append(legend([["active", "moving element"], ["compare", "compared with"], ["done", "settled"]]));
    }
    player.onReset = () => {
      heap = [];
      [1, 4, 2, 7, 5, 3, 6].forEach((v) => heap.push(v));
      player.load([fr("A <b>min-heap</b>: every parent ≤ its children, so the smallest element is always at the root. This is how PriorityQueue works. Try add(0) or poll().", null)]);
    };
    player.onReset();
    return player;
  },
};

/* ============================== Union find ============================== */
VIZ.unionfind = {
  mount(host) {
    const PSEUDO = [
      "find(p):                       // UnionFind.find",
      "  root = p",
      "  while root != id[root]: root = id[root]",
      "  // path compression:",
      "  while p != root:",
      "    next = id[p]; id[p] = root; p = next",
      "  return root",
      "",
      "unify(p, q):",
      "  root1 = find(p); root2 = find(q)",
      "  if root1 == root2: return   // already joined",
      "  if sz[root1] < sz[root2]:",
      "    sz[root2] += sz[root1]; id[root1] = root2",
      "  else:",
      "    sz[root1] += sz[root2]; id[root2] = root1",
      "  numComponents--",
    ];
    let id, sz, comps, n;
    const player = new Player(host, { render, pseudo: PSEUDO });
    const pIn = numInput("0"), qIn = numInput("1"), nIn = numInput("10");
    player.toolbar.append(
      h("label", { class: "field" }, "p", pIn), h("label", { class: "field" }, "q", qIn),
      btn("unify(p, q)", () => unify(), "primary"), btn("find(p)", () => findOp()), btn("connected(p, q)", () => connected()),
      h("span", { class: "sep" }), btn("Random union", () => { pIn.value = Math.floor(Math.random() * n); qIn.value = Math.floor(Math.random() * n); unify(); }),
      h("span", { class: "sep" }), h("label", { class: "field" }, "n", nIn), btn("New", () => player.reset()));
    onEnter(qIn, unify);

    const fr = (msg, line, cls = {}, vars = {}) => ({ state: { id: id.slice(), sz: sz.slice(), cls }, msg, line, vars: { components: comps, ...vars } });
    const read = (input) => { const v = parseNumbers(input.value, { limit: 1 }); if (!v || !v.length || v[0] < 0 || v[0] >= n) { toast(`Use an element between 0 and ${n - 1}`); return null; } return v[0]; };

    function find(frames, p, tag) {
      let root = p;
      const path = [p];
      frames.push(fr(`${tag}find(${p}): follow parent links up to the root.`, [0, 1], { [p]: "active" }, { p }));
      while (root !== id[root]) {
        root = id[root];
        path.push(root);
        frames.push(fr(`${tag}id[${path[path.length - 2]}] = ${root}, so move up to ${root}.`, 2, Object.fromEntries(path.map((x) => [x, "compare"]).concat([[root, "active"]])), { root }));
      }
      frames.push(fr(`${tag}${root} is its own parent, so <b>${root}</b> is the root.`, 2, { [root]: "done" }, { root }));
      let cur = p, changed = false;
      while (cur !== root) {
        const next = id[cur];
        if (next !== root) { id[cur] = root; changed = true; frames.push(fr(`${tag}Path compression: point ${cur} directly at root ${root}. Future finds become almost O(1).`, [4, 5], { [cur]: "active", [root]: "done" })); }
        cur = next;
      }
      if (!changed && path.length > 2) frames.push(fr(`${tag}Path already compressed.`, 4, { [root]: "done" }));
      return root;
    }
    function unify() {
      const p = read(pIn), q = read(qIn); if (p === null || q === null) return;
      const frames = [fr(`<b>unify(${p}, ${q})</b>: merge the groups containing ${p} and ${q}.`, 8, { [p]: "pointer", [q]: "pointer" })];
      const r1 = find(frames, p, "① ");
      const r2 = find(frames, q, "② ");
      if (r1 === r2) { frames.push(fr(`Both have root ${r1}: they're <b>already connected</b>, nothing to do.`, 10, { [r1]: "done" })); player.append(frames); return; }
      let small = r1, big = r2;
      if (sz[r1] >= sz[r2]) { small = r2; big = r1; }
      frames.push(fr(`Union by size: the group of ${small} (size ${sz[small]}) is smaller than the group of ${big} (size ${sz[big]}), so attach ${small} under ${big}. This keeps trees shallow.`, sz[r1] < sz[r2] ? [11, 12] : [13, 14], { [small]: "active", [big]: "done" }));
      sz[big] += sz[small]; sz[small] = 0; id[small] = big; comps--;
      frames.push(fr(`Merged. Now ${comps} component(s).`, 15, { [small]: "active", [big]: "done" }));
      player.append(frames);
    }
    function findOp() {
      const p = read(pIn); if (p === null) return;
      const frames = [];
      const r = find(frames, p, "");
      frames.push(fr(`find(${p}) = <b>${r}</b>.`, 6, { [r]: "done", [p]: "pointer" }));
      player.append(frames);
    }
    function connected() {
      const p = read(pIn), q = read(qIn); if (p === null || q === null) return;
      const frames = [];
      const a = find(frames, p, "① "), b = find(frames, q, "② ");
      frames.push(fr(`Roots ${a} and ${b}: ${p} and ${q} are <b>${a === b ? "connected" : "not connected"}</b>.`, 9, { [a]: "done", [b]: a === b ? "done" : "compare" }));
      player.append(frames);
    }
    function render(f, stage) {
      const { id: ids, sz: sizes, cls } = f.state;
      const nodes = ids.map((parent, i) => ({ id: i, parent }));
      const edgeCls = {};
      stage.append(labeled("forest (each tree = one component; arrow up = parent link)", renderForest(nodes, { cls, edgeCls })));
      stage.append(h("div", { style: { display: "flex", gap: "28px", flexWrap: "wrap" } },
        labeled("id[] (parent)", renderCells(ids.map((v, i) => ({ v, cls: cls[i] || "" })), { small: true })),
        labeled("sz[] (size, roots only)", renderCells(sizes.map((v, i) => ({ v: ids[i] === i ? v : "·", cls: "" })), { small: true }))));
      stage.append(legend([["active", "current"], ["compare", "on the path"], ["done", "root"], ["pointer", "query"]]));
    }
    player.onReset = () => {
      n = Math.min(Math.max(parseNumbers(nIn.value, { limit: 1 })?.[0] || 10, 2), 16);
      nIn.value = n;
      id = Array.from({ length: n }, (_, i) => i); sz = new Array(n).fill(1); comps = n;
      player.load([fr(`${n} elements, each in its own group (id[i] = i). Union-Find answers "are these two connected?" almost instantly. It's the engine behind Kruskal's MST.`, null)]);
    };
    player.onReset();
    return player;
  },
};
