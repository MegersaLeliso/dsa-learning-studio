/* Visualizers: dynamic array, stack, queue, doubly linked list. */
"use strict";

/* ============================ Dynamic array ============================ */
VIZ.dynarray = {
  mount(host) {
    const PSEUDO = [
      "add(elem):                     // IntArray.add",
      "  if len == capacity:",
      "    capacity = capacity == 0 ? 1 : capacity * 2",
      "    arr = Arrays.copyOf(arr, capacity)",
      "  arr[len++] = elem",
      "",
      "removeAt(i):",
      "  for j = i .. len-2:  arr[j] = arr[j+1]",
      "  len--",
      "",
      "get(i):   return arr[i]        // O(1)",
      "indexOf(x):",
      "  for i = 0 .. len-1:",
      "    if arr[i] == x: return i",
      "  return -1",
    ];
    let model;
    const player = new Player(host, { render, pseudo: PSEUDO });
    const valIn = numInput("7");
    const idxIn = numInput("0");
    player.toolbar.append(
      h("label", { class: "field" }, "value", valIn), btn("add(value)", () => add(), "primary"),
      btn("indexOf(value)", () => search()),
      h("span", { class: "sep" }),
      h("label", { class: "field" }, "index", idxIn), btn("get(index)", () => get()), btn("removeAt(index)", () => removeAt()),
      h("span", { class: "sep" }), btn("Add 5 random", () => { for (let i = 0; i < 5; i++) add(randomInts(1)[0]); }));
    onEnter(valIn, add);
    onEnter(idxIn, get);

    function snap(extra = {}) {
      return { arr: model.arr.slice(), len: model.len, cap: model.cap, ...extra };
    }
    function frame(msg, line, extra, vars) {
      return { state: snap(extra), msg, line, vars: { len: model.len, capacity: model.cap, ...(vars || {}) } };
    }
    function readVal() {
      const v = parseNumbers(valIn.value, { limit: 1 });
      if (!v || !v.length) { toast("Enter a whole number between -999 and 999"); return null; }
      return v[0];
    }
    function readIdx() {
      const v = parseNumbers(idxIn.value, { limit: 1 });
      if (!v || !v.length) { toast("Enter an index"); return null; }
      return v[0];
    }
    function add(value) {
      const v = value ?? readVal();
      if (v === null) return;
      const frames = [];
      frames.push(frame(`Call <b>add(${v})</b>. Is there room? len = ${model.len}, capacity = ${model.cap}.`, [0, 1]));
      if (model.len === model.cap) {
        const newCap = model.cap === 0 ? 1 : model.cap * 2;
        const next = new Array(newCap).fill(undefined);
        frames.push(frame(`The array is <b>full</b>. Allocate a new array with double the capacity: ${model.cap} → <b>${newCap}</b>.`, 2, { next: next.slice() }, { capacity: newCap }));
        for (let i = 0; i < model.len; i++) {
          next[i] = model.arr[i];
          frames.push(frame(`Copy arr[${i}] = ${model.arr[i]} into the new array. Resizing costs O(n), but it happens rarely.`, 3, { next: next.slice(), copyAt: i }, { capacity: newCap, i }));
        }
        model.arr = next;
        model.cap = newCap;
        frames.push(frame(`Swap in the bigger array. Because capacity doubles, the total copying work stays O(1) <i>amortized</i> per add.`, 3));
      }
      model.arr[model.len] = v;
      model.len++;
      frames.push(frame(`Write ${v} at index ${model.len - 1} and increment len to ${model.len}.`, 4, { hl: { [model.len - 1]: "active pop" } }));
      player.append(frames);
    }
    function get() {
      const i = readIdx();
      if (i === null) return;
      if (i < 0 || i >= model.len) {
        player.append([frame(`<b>IndexOutOfBounds</b>: index ${i} is outside 0..${model.len - 1}.`, 10)]);
        return;
      }
      player.append([frame(`<b>get(${i})</b> = ${model.arr[i]}. The address is base + ${i} × 4 bytes, computed directly. No loop, so O(1).`, 10, { hl: { [i]: "pointer" } }, { i })]);
    }
    function search() {
      const x = readVal();
      if (x === null) return;
      const frames = [frame(`<b>indexOf(${x})</b>: an unsorted array has no shortcut, so check each element in turn.`, 11)];
      for (let i = 0; i < model.len; i++) {
        const hit = model.arr[i] === x;
        frames.push(frame(hit ? `arr[${i}] = ${x}. <b>Found it</b> at index ${i} after ${i + 1} comparison(s).` : `arr[${i}] = ${model.arr[i]} ≠ ${x}, keep going…`,
          hit ? 13 : [12, 13], { hl: { [i]: hit ? "done" : "compare" } }, { i }));
        if (hit) { player.append(frames); return; }
      }
      frames.push(frame(`Checked all ${model.len} elements and none matched, so return <b>-1</b>. Worst case is O(n).`, 14));
      player.append(frames);
    }
    function removeAt() {
      const i = readIdx();
      if (i === null) return;
      if (i < 0 || i >= model.len) {
        player.append([frame(`<b>IndexOutOfBounds</b>: index ${i} is outside 0..${model.len - 1}.`, 6)]);
        return;
      }
      const frames = [frame(`<b>removeAt(${i})</b>: remove ${model.arr[i]}. Every element to its right must shift left to close the gap.`, 6, { hl: { [i]: "active" } })];
      for (let j = i; j < model.len - 1; j++) {
        model.arr[j] = model.arr[j + 1];
        frames.push(frame(`arr[${j}] = arr[${j + 1}] (${model.arr[j]})`, 7, { hl: { [j]: "compare", [j + 1]: "pointer" } }, { j }));
      }
      model.len--;
      model.arr[model.len] = undefined;
      frames.push(frame(`Decrement len to ${model.len}. Removing near the front shifts up to n elements, so it is O(n).`, 8));
      player.append(frames);
    }
    function render(f, stage) {
      const s = f.state;
      stage.append(stats([["len", s.len], ["capacity", s.cap], ["free slots", s.cap - s.len]]));
      const items = s.arr.map((v, i) => ({
        v: i < s.len ? v : undefined,
        cls: (s.hl && s.hl[i]) || (s.copyAt === i ? "compare" : ""),
        bottom: i === s.len ? "len" : "",
      }));
      if (s.len === s.cap) items.push({ v: undefined, cls: "dim", bottom: "len" });
      stage.append(labeled("arr (backing array)", items.length ? renderCells(items) : h("div", { class: "muted" }, "capacity 0: no slots yet")));
      if (s.next) {
        stage.append(labeled(`new array (capacity ${s.next.length})`, renderCells(s.next.map((v, i) => ({ v, cls: s.copyAt === i ? "active pop" : "" })))));
      }
      stage.append(legend([["active", "written"], ["compare", "read / compared"], ["pointer", "accessed"]]));
    }
    player.onReset = () => {
      model = { arr: [3, 8, 1, undefined], len: 3, cap: 4 };
      player.load([frame("A dynamic array with capacity 4 holding 3 numbers. IntArray.java starts at capacity 8. Add values to fill it and watch it grow.", null)]);
    };
    player.onReset();
    return player;
  },
};

/* ================================ Stack ================================ */
VIZ.stack = {
  mount(host) {
    const PSEUDO = [
      "push(elem):                    // ArrayStack.push",
      "  if size == capacity:",
      "    capacity *= 2",
      "    data = Arrays.copyOf(data, capacity)",
      "  data[size++] = elem",
      "",
      "pop():",
      "  if isEmpty(): throw EmptyStackException",
      "  elem = data[--size]",
      "  data[size] = null           // avoid memory leak",
      "  return elem",
      "",
      "peek():",
      "  if isEmpty(): throw EmptyStackException",
      "  return data[size - 1]",
    ];
    const BRACKETS = [
      "isBalanced(s):",
      "  stack = new Stack()",
      "  for ch in s:",
      "    if ch is an opener ( [ {:",
      "      stack.push(ch)",
      "    else if ch is a closer ) ] }:",
      "      if stack.isEmpty() or",
      "         stack.pop() != match(ch):",
      "        return false",
      "  return stack.isEmpty()",
    ];
    let model;
    const player = new Player(host, { render, pseudo: PSEUDO });
    const valIn = numInput("5");
    const brIn = numInput("{[()()]}", "mid");
    player.toolbar.append(
      h("label", { class: "field" }, "value", valIn), btn("push(value)", () => push(), "primary"), btn("pop()", () => pop()), btn("peek()", () => peek()),
      h("span", { class: "sep" }),
      h("label", { class: "field" }, "brackets", brIn), btn("Check balance", () => brackets()));
    onEnter(valIn, push);
    onEnter(brIn, brackets);

    const snap = (extra) => ({ data: model.data.slice(), size: model.size, cap: model.cap, ...extra });
    const fr = (msg, line, extra, vars) => ({ state: snap(extra), msg, line, pseudo: PSEUDO, pseudoTitle: "ArrayStack", vars: { size: model.size, capacity: model.cap, ...(vars || {}) } });

    function push() {
      const v = parseNumbers(valIn.value, { limit: 1 });
      if (!v || !v.length) { toast("Enter a whole number"); return; }
      const x = v[0];
      const frames = [fr(`<b>push(${x})</b>: check whether the backing array has room (size ${model.size} / capacity ${model.cap}).`, [0, 1])];
      if (model.size === model.cap) {
        model.cap *= 2;
        model.data = model.data.concat(new Array(model.cap - model.data.length).fill(undefined));
        frames.push(fr(`Full, so double the capacity to <b>${model.cap}</b> and copy the elements. Rare O(n) work, O(1) amortized.`, [2, 3], { grew: true }));
      }
      model.data[model.size++] = x;
      frames.push(fr(`Place ${x} at data[${model.size - 1}] and increment size. The new element is the <b>top</b>.`, 4, { hlTop: "active" }));
      player.append(frames);
      valIn.value = String(Math.floor(Math.random() * 90) + 10);
    }
    function pop() {
      if (model.size === 0) {
        player.append([fr("<b>pop()</b> on an empty stack throws <b>EmptyStackException</b>. Always check isEmpty() first.", [6, 7])]);
        return;
      }
      const top = model.data[model.size - 1];
      const frames = [fr(`<b>pop()</b>: the top element is ${top}. LIFO means the last one in is the first one out.`, [6, 8], { hlTop: "active" })];
      model.size--;
      model.data[model.size] = undefined;
      frames.push(fr(`Return <b>${top}</b>. size is now ${model.size} and the slot is set to null.`, [9, 10], { popped: top }));
      player.append(frames);
    }
    function peek() {
      if (model.size === 0) {
        player.append([fr("<b>peek()</b> on an empty stack throws <b>EmptyStackException</b>.", [12, 13])]);
        return;
      }
      player.append([fr(`<b>peek()</b> returns ${model.data[model.size - 1]} without removing it. O(1).`, [12, 14], { hlTop: "pointer" })]);
    }
    function brackets() {
      const s = brIn.value.slice(0, 24);
      const pairs = { ")": "(", "]": "[", "}": "{" };
      const st = [];
      const frames = [];
      const bf = (msg, line, i, cls) => ({
        state: { mode: "brackets", s, i, stack: st.slice(), cls }, msg, line, pseudo: BRACKETS, pseudoTitle: "Bracket matching",
        vars: { i: i < 0 ? "–" : i, ch: s[i] ?? "–", "stack.size": st.length },
      });
      frames.push(bf(`Check whether <b>${esc(s)}</b> is balanced. A stack remembers which brackets are still open.`, [0, 1], -1));
      for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if ("([{".includes(ch)) {
          st.push(ch);
          frames.push(bf(`'${esc(ch)}' opens a bracket, so push it.`, [2, 3, 4], i, "active"));
        } else if (pairs[ch]) {
          if (!st.length) {
            frames.push(bf(`'${esc(ch)}' closes a bracket but the stack is empty. <b>Not balanced.</b>`, [5, 6, 8], i, "compare"));
            player.append(frames); return;
          }
          const top = st.pop();
          if (top !== pairs[ch]) {
            frames.push(bf(`'${esc(ch)}' closes, but the top was '${esc(top)}'. They don't match: <b>not balanced.</b>`, [5, 7, 8], i, "compare"));
            player.append(frames); return;
          }
          frames.push(bf(`'${esc(ch)}' matches the top '${esc(top)}', so pop it.`, [5, 7], i, "done"));
        } else {
          frames.push(bf(`'${esc(ch)}' is not a bracket, skip.`, 2, i));
        }
      }
      frames.push(bf(st.length ? `Reached the end with ${st.length} unclosed bracket(s): <b>not balanced.</b>` : "Reached the end with an empty stack: <b>balanced!</b>", 9, s.length));
      player.append(frames);
    }
    function render(f, stage) {
      const s = f.state;
      if (s.mode === "brackets") {
        stage.append(labeled("input", renderCells([...s.s].map((c, i) => ({ v: c, cls: i === s.i ? (s.cls || "pointer") : i < s.i ? "dim" : "", top: i === s.i ? "ch" : "" })))));
        const tower = h("div", { class: "tower" }, s.stack.map((c, i) => h("div", { class: "blk" + (i === s.stack.length - 1 ? " top-mark" : "") }, c)));
        stage.append(labeled("stack", tower));
        return;
      }
      const tower = h("div", { class: "tower" });
      for (let i = 0; i < s.size; i++) {
        const isTop = i === s.size - 1;
        tower.append(h("div", { class: "blk" + (isTop && s.hlTop ? " " + s.hlTop + " top-mark" : isTop ? " top-mark" : "") }, String(s.data[i])));
      }
      const towerCol = h("div", null, h("div", { class: "row-label" }, "logical view (top ↑)"),
        s.popped !== undefined ? h("div", { class: "ghost-blk", style: { width: "130px", marginBottom: "6px" } }, "↑ " + s.popped) : null, tower);
      const arr = s.data.map((v, i) => ({ v: i < s.size ? v : undefined, cls: i === s.size - 1 && s.hlTop ? s.hlTop : "", bottom: i === s.size - 1 ? "top" : i === s.size ? "size" : "" }));
      const arrCol = h("div", { style: { flex: "1", minWidth: "0" } }, h("div", { class: "row-label" }, "backing array: data[]" + (s.grew ? " (just doubled)" : "")), renderCells(arr), h("div", { style: { height: "16px" } }), stats([["size", s.size], ["capacity", s.cap]]));
      stage.append(h("div", { class: "stack-area" }, towerCol, arrCol));
    }
    player.onReset = () => {
      model = { data: [4, 9, undefined, undefined], size: 2, cap: 4 };
      player.load([fr("An ArrayStack with capacity 4 (the reference repo starts at 16, smaller here so you can see it grow). Push a few values, then pop.", null)]);
    };
    player.onReset();
    return player;
  },
};

/* ======================== Queue (circular array) ======================== */
VIZ.queue = {
  mount(host) {
    const PSEUDO = [
      "offer(elem):                   // ArrayQueue.offer",
      "  if isFull(): throw \"Queue is full\"",
      "  data[rear] = elem",
      "  rear = (rear + 1) % data.length",
      "",
      "poll():",
      "  if isEmpty(): throw \"Queue is empty\"",
      "  elem = data[front]",
      "  front = (front + 1) % data.length",
      "  return elem",
      "",
      "isEmpty(): rear == front",
      "isFull():  (front + data.length - rear)",
      "              % data.length == 1",
    ];
    let model;
    const player = new Player(host, { render, pseudo: PSEUDO });
    const valIn = numInput("7");
    const capIn = numInput("5");
    player.toolbar.append(
      h("label", { class: "field" }, "value", valIn), btn("offer(value)", () => offer(), "primary"), btn("poll()", () => poll()), btn("peek()", () => peek()),
      h("span", { class: "sep" }), h("label", { class: "field" }, "capacity", capIn), btn("New queue", () => player.reset()));
    onEnter(valIn, offer);

    const size = () => (model.rear - model.front + model.data.length) % model.data.length;
    const fr = (msg, line, extra) => ({
      state: { data: model.data.slice(), front: model.front, rear: model.rear, live: liveSet(), ...extra },
      msg, line, vars: { front: model.front, rear: model.rear, size: size(), "data.length": model.data.length },
    });
    function liveSet() {
      const live = [];
      for (let i = model.front; i !== model.rear; i = (i + 1) % model.data.length) live.push(i);
      return live;
    }
    function offer() {
      const v = parseNumbers(valIn.value, { limit: 1 });
      if (!v || !v.length) { toast("Enter a whole number"); return; }
      const x = v[0];
      const L = model.data.length;
      if ((model.front + L - model.rear) % L === 1) {
        player.append([fr(`<b>offer(${x})</b>: the queue is <b>full</b>. One slot always stays empty, otherwise front == rear would be ambiguous (empty or full?).`, [0, 1, 12, 13], { hl: { [model.rear]: "compare" } })]);
        return;
      }
      const frames = [fr(`<b>offer(${x})</b>: write at the <b>rear</b> (index ${model.rear}).`, [0, 2], { hl: { [model.rear]: "active" } })];
      model.data[model.rear] = x;
      const old = model.rear;
      model.rear = (model.rear + 1) % L;
      frames.push(fr(`Advance rear: (${old} + 1) % ${L} = <b>${model.rear}</b>${model.rear === 0 ? ". It <b>wrapped around</b> to the start" : ""}.`, 3, { hl: { [old]: "done" } }));
      player.append(frames);
      valIn.value = String(Math.floor(Math.random() * 90) + 10);
    }
    function poll() {
      const L = model.data.length;
      if (model.front === model.rear) {
        player.append([fr("<b>poll()</b> on an empty queue (front == rear) throws.", [5, 6, 11])]);
        return;
      }
      const x = model.data[model.front];
      const frames = [fr(`<b>poll()</b>: take the element at the <b>front</b> (index ${model.front}): ${x}. FIFO means first in, first out.`, [5, 7], { hl: { [model.front]: "active" } })];
      const old = model.front;
      model.front = (model.front + 1) % L;
      frames.push(fr(`Advance front: (${old} + 1) % ${L} = <b>${model.front}</b>. The old value is still in memory but outside the live range, so it gets overwritten later.`, [8, 9], { polled: x }));
      player.append(frames);
    }
    function peek() {
      if (model.front === model.rear) { player.append([fr("<b>peek()</b> on an empty queue throws.", 11)]); return; }
      player.append([fr(`<b>peek()</b> = ${model.data[model.front]}, the element at front. O(1).`, 7, { hl: { [model.front]: "pointer" } })]);
    }
    function render(f, stage) {
      const s = f.state;
      const L = s.data.length;
      const live = new Set(s.live);
      const items = s.data.map((v, i) => {
        const labels = [];
        if (i === s.front) labels.push("front");
        if (i === s.rear) labels.push("rear");
        return { v: v === undefined ? undefined : v, cls: (s.hl && s.hl[i]) || (live.has(i) ? "" : v !== undefined ? "dim" : ""), top: labels.join(" / ") };
      });
      // ring
      const size = 260, c = size / 2, R = 92;
      const svg = S("svg", { class: "viz-svg", viewBox: `0 0 ${size} ${size}`, style: { width: size + "px", height: size + "px" } });
      svg.append(S("circle", { cx: c, cy: c, r: R, style: { fill: "none", stroke: "var(--border)", strokeWidth: 1.5, strokeDasharray: "4 5" } }));
      s.data.forEach((v, i) => {
        const a = (2 * Math.PI * i) / L - Math.PI / 2;
        const x = c + R * Math.cos(a), y = c + R * Math.sin(a);
        const cls = (s.hl && s.hl[i]) || (live.has(i) ? "pointer" : v !== undefined ? "dim" : "");
        svg.append(S("rect", { class: "node-c " + cls, x: x - 19, y: y - 17, width: 38, height: 34, rx: 7 }));
        svg.append(S("text", { class: "node-t", x, y }, v === undefined ? "" : String(v)));
        const lx = c + (R + 32) * Math.cos(a), ly = c + (R + 32) * Math.sin(a);
        svg.append(S("text", { class: "node-sub", x: lx, y: ly + 4 }, String(i)));
        const tags = [];
        if (i === s.front) tags.push("F");
        if (i === s.rear) tags.push("R");
        if (tags.length) {
          const ix = c + (R - 38) * Math.cos(a), iy = c + (R - 38) * Math.sin(a);
          svg.append(S("text", { class: "node-label", x: ix, y: iy + 4 }, tags.join("/")));
        }
      });
      const order = s.live.map((i) => s.data[i]);
      const logical = h("div", { class: "ds-list" }, order.length ? [h("span", { class: "muted", style: { marginRight: "6px" } }, "front →"), order.map((v, k) => h("span", { class: "ds-item" + (k === 0 ? " active" : "") }, String(v))), h("span", { class: "muted", style: { marginLeft: "6px" } }, "← rear")] : h("span", { class: "ds-empty" }, "empty"));
      stage.append(h("div", { class: "stack-area", style: { alignItems: "center" } },
        h("div", null, h("div", { class: "row-label" }, "circular view"), svg),
        h("div", { style: { flex: "1", minWidth: "0", display: "flex", flexDirection: "column", gap: "18px" } },
          labeled("backing array: data[] (capacity + 1 slots)", renderCells(items)),
          labeled("queue order", logical),
          s.polled !== undefined ? h("div", { class: "note" }, `poll() returned ${s.polled}`) : null,
          legend([["pointer", "in the queue"], ["active", "being written / read"], ["muted", "stale (logically removed)"]]))));
    }
    player.onReset = () => {
      const cap = Math.min(Math.max(parseNumbers(capIn.value, { limit: 1 })?.[0] || 5, 2), 12);
      capIn.value = cap;
      model = { data: new Array(cap + 1).fill(undefined), front: 0, rear: 0 };
      player.load([fr(`An empty ArrayQueue with capacity ${cap}. Its array has ${cap + 1} slots, because one is always kept free. Offer and poll several times and watch front and rear chase each other around the ring.`, null)]);
    };
    player.onReset();
    return player;
  },
};

/* ========================= Doubly linked list ========================= */
VIZ.linkedlist = {
  mount(host) {
    const PSEUDO = [
      "addLast(elem):                 // DoublyLinkedList",
      "  if isEmpty(): head = tail = new Node(elem)",
      "  else: tail.next = new Node(elem, tail, null)",
      "        tail = tail.next",
      "  size++",
      "",
      "addFirst(elem):  mirror image at head",
      "",
      "addAt(index, elem):",
      "  temp = head; walk index-1 steps",
      "  newNode = new Node(elem, temp, temp.next)",
      "  temp.next.prev = newNode; temp.next = newNode",
      "",
      "removeAt(index):",
      "  if index < size/2: trav = head, walk forward",
      "  else:              trav = tail, walk backward",
      "  trav.prev.next = trav.next",
      "  trav.next.prev = trav.prev",
      "",
      "indexOf(x):",
      "  for trav = head, i = 0; trav != null; i++:",
      "    if trav.data == x: return i",
      "  return -1",
    ];
    let model, nextId;
    const player = new Player(host, { render, pseudo: PSEUDO });
    const valIn = numInput("6");
    const idxIn = numInput("1");
    player.toolbar.append(
      h("label", { class: "field" }, "value", valIn),
      btn("addFirst", () => addFirst(), "primary"), btn("addLast", () => addLast(), "primary"), btn("indexOf", () => indexOf()),
      h("span", { class: "sep" }), h("label", { class: "field" }, "index", idxIn), btn("addAt", () => addAt()), btn("removeAt", () => removeAt()),
      h("span", { class: "sep" }), btn("removeFirst", () => removeAt(0)), btn("removeLast", () => removeAt(model.length - 1)));
    onEnter(valIn, addLast);

    const fr = (msg, line, extra = {}, vars = {}) => ({ state: { list: model.map((n) => ({ ...n })), ...extra }, msg, line, vars: { size: model.length, ...vars } });
    const readVal = () => { const v = parseNumbers(valIn.value, { limit: 1 }); if (!v || !v.length) { toast("Enter a whole number"); return null; } return v[0]; };
    const readIdx = () => { const v = parseNumbers(idxIn.value, { limit: 1 }); if (!v || !v.length) { toast("Enter an index"); return null; } return v[0]; };

    function addFirst() {
      const v = readVal(); if (v === null) return;
      const node = { id: nextId++, v };
      model.unshift(node);
      player.append([fr(`<b>addFirst(${v})</b>: the new node points forward to the old head, then head moves to it. No shifting needed, so O(1).`, 6, { hl: { [node.id]: "active pop" } })]);
    }
    function addLast() {
      const v = readVal(); if (v === null) return;
      const node = { id: nextId++, v };
      const frames = [];
      if (!model.length) {
        model.push(node);
        frames.push(fr(`<b>addLast(${v})</b> on an empty list: head and tail both point to the new node.`, [0, 1, 4], { hl: { [node.id]: "active pop" } }));
      } else {
        frames.push(fr(`<b>addLast(${v})</b>: we keep a <b>tail</b> reference, so we can jump straight to the end.`, 0, { hl: { [model[model.length - 1].id]: "pointer" } }));
        model.push(node);
        frames.push(fr(`Link tail.next → new node and new node.prev → old tail, then move tail. O(1).`, [2, 3, 4], { hl: { [node.id]: "active pop" } }));
      }
      player.append(frames);
      valIn.value = String(Math.floor(Math.random() * 90) + 10);
    }
    function addAt() {
      const v = readVal(); const i = readIdx(); if (v === null || i === null) return;
      if (i < 0 || i > model.length) { player.append([fr(`<b>IndexOutOfBounds</b>: valid indices for addAt are 0..${model.length}.`, 8)]); return; }
      if (i === 0) return addFirst();
      if (i === model.length) return addLast();
      const frames = [];
      for (let k = 0; k <= i - 1; k++) {
        frames.push(fr(`<b>addAt(${i}, ${v})</b>: walk to the node before position ${i}… (step ${k})`, 9, { hl: { [model[k].id]: "pointer" }, trav: model[k].id }, { k }));
      }
      const node = { id: nextId++, v };
      model.splice(i, 0, node);
      frames.push(fr(`Splice the new node in by rewiring 4 pointers. Getting there was the O(n) part; the rewiring is O(1).`, [10, 11], { hl: { [node.id]: "active pop", [model[i - 1].id]: "pointer" } }));
      player.append(frames);
    }
    function removeAt(index) {
      const i = index ?? readIdx(); if (i === null) return;
      if (!model.length) { player.append([fr("The list is empty, so there's nothing to remove.", 13)]); return; }
      if (i < 0 || i >= model.length) { player.append([fr(`<b>IndexOutOfBounds</b>: valid indices are 0..${model.length - 1}.`, 13)]); return; }
      const frames = [];
      const fromFront = i < model.length / 2;
      if (fromFront) {
        for (let k = 0; k <= i; k++) frames.push(fr(`<b>removeAt(${i})</b>: ${i} < size/2, so walk from the <b>head</b> (step ${k}).`, 14, { hl: { [model[k].id]: k === i ? "active" : "pointer" }, trav: model[k].id }, { trav: k }));
      } else {
        for (let k = model.length - 1; k >= i; k--) frames.push(fr(`<b>removeAt(${i})</b>: ${i} ≥ size/2, so walk from the <b>tail</b>, which is closer.`, 15, { hl: { [model[k].id]: k === i ? "active" : "pointer" }, trav: model[k].id }, { trav: k }));
      }
      const removed = model.splice(i, 1)[0];
      frames.push(fr(`Unlink node ${removed.v}: its neighbours now point to each other. Removed <b>${removed.v}</b>.`, [16, 17], { removed: removed.v }));
      player.append(frames);
    }
    function indexOf() {
      const v = readVal(); if (v === null) return;
      const frames = [fr(`<b>indexOf(${v})</b>: no random access, so we must follow next pointers from head.`, [19, 20])];
      for (let k = 0; k < model.length; k++) {
        const hit = model[k].v === v;
        frames.push(fr(hit ? `Found ${v} at index ${k}.` : `${model[k].v} ≠ ${v}, follow next →`, hit ? 21 : 20, { hl: { [model[k].id]: hit ? "done" : "compare" }, trav: model[k].id }, { i: k }));
        if (hit) { player.append(frames); return; }
      }
      frames.push(fr(`Reached null without finding ${v}: return -1.`, 22));
      player.append(frames);
    }
    function render(f, stage) {
      const { list, hl = {}, trav, removed } = f.state;
      const row = h("div", { class: "ll-row" });
      row.append(h("span", { class: "ll-null" }, "null"), h("span", { class: "ll-link" }, "⇠"));
      list.forEach((n, i) => {
        const tags = [];
        if (i === 0) tags.push("head");
        if (i === list.length - 1) tags.push("tail");
        if (n.id === trav) tags.push("trav");
        row.append(h("div", { class: "ll-node" },
          h("div", { class: "cell-ptr top" }, tags.join(" · ")),
          h("div", { class: "ll-box " + (hl[n.id] || "") }, h("span", { class: "ptr" }, "prev"), h("span", { class: "data" }, String(n.v)), h("span", { class: "ptr" }, "next")),
          h("div", { class: "cell-idx" }, String(i))));
        if (i < list.length - 1) row.append(h("span", { class: "ll-link" }, "⇄"));
      });
      row.append(h("span", { class: "ll-link" }, "⇢"), h("span", { class: "ll-null" }, "null"));
      stage.append(labeled("doubly linked list", list.length ? row : h("div", { class: "muted" }, "head = tail = null (empty list)")));
      stage.append(stats([["size", list.length], ["head", list[0]?.v ?? "null"], ["tail", list[list.length - 1]?.v ?? "null"]]));
      if (removed !== undefined) stage.append(h("div", { class: "note" }, `Removed ${removed}`));
      stage.append(legend([["pointer", "traversal pointer"], ["active", "inserted / removing"], ["compare", "compared"], ["done", "found"]]));
    }
    player.onReset = () => {
      nextId = 0;
      model = [12, 5, 31, 8].map((v) => ({ id: nextId++, v }));
      player.load([fr("A doubly linked list: each node stores data plus <b>prev</b> and <b>next</b> references. Nodes live anywhere in memory, so there are no shifts on insert but also no O(1) indexing.", null)]);
    };
    player.onReset();
    return player;
  },
};
