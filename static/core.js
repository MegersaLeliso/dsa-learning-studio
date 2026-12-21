/* Shared helpers, the step player, and reusable renderers. */
"use strict";

const SVGNS = "http://www.w3.org/2000/svg";

function esc(value) {
  return String(value)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function applyAttrs(node, attrs) {
  if (!attrs) return;
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "class") node.setAttribute("class", value);
    else if (key === "style" && typeof value === "object") Object.assign(node.style, value);
    else if (key === "html") node.innerHTML = value;
    else if (key === "text") node.textContent = value;
    else if (key.startsWith("on") && typeof value === "function") node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? "" : value);
  }
}

function appendKids(node, kids) {
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false) continue;
    node.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
}

/** Create an HTML element. */
function h(tag, attrs, ...kids) {
  const node = document.createElement(tag);
  applyAttrs(node, attrs);
  appendKids(node, kids);
  return node;
}

/** Create an SVG element. */
function S(tag, attrs, ...kids) {
  const node = document.createElementNS(SVGNS, tag);
  applyAttrs(node, attrs);
  appendKids(node, kids);
  return node;
}

const clone = (value) => (typeof structuredClone === "function" ? structuredClone(value) : JSON.parse(JSON.stringify(value)));

/** Parse "5, 3 8 -1" into numbers. Returns null if anything is not a number. */
function parseNumbers(text, { integers = true, min = -999, max = 999, limit = 40 } = {}) {
  const parts = String(text).split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return [];
  const values = [];
  for (const part of parts) {
    const value = Number(part);
    if (!Number.isFinite(value) || (integers && !Number.isInteger(value))) return null;
    if (value < min || value > max) return null;
    values.push(value);
  }
  return values.slice(0, limit);
}

function randomInts(count, lo = 1, hi = 99) {
  return Array.from({ length: count }, () => lo + Math.floor(Math.random() * (hi - lo + 1)));
}

function toast(message) {
  let node = document.querySelector(".toast");
  if (!node) {
    node = h("div", { class: "toast" });
    document.body.append(node);
  }
  node.textContent = message;
  node.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => node.classList.remove("show"), 2200);
}

/* ------------------------------------------------------------------ */
/* Player: drives a list of frames. Each frame:                        */
/*   { state, msg (HTML), line (number | number[]), vars: {k: v} }     */
/* ------------------------------------------------------------------ */

const SPEEDS = [1600, 1200, 900, 700, 520, 380, 270, 180, 110, 60];

class Player {
  constructor(host, { render, pseudo = null, pseudoTitle = "Pseudocode", side = null }) {
    this.renderFn = render;
    this.frames = [];
    this.index = 0;
    this.timer = null;
    this.speed = Number(localStorage.getItem("studio.speed") || 5);

    this.toolbar = h("div", { class: "viz-toolbar" });
    this.stage = h("div", { class: "stage" });
    this.pseudoTitle = h("div", { class: "pseudo-title" }, pseudoTitle);
    this.pseudoEl = h("pre", { class: "pseudo" });
    this.varsEl = h("div", { class: "vars" });
    this.sideExtra = h("div");
    this.side = h("div", { class: "side-panel" }, this.pseudoTitle, this.pseudoEl, this.varsEl, this.sideExtra);
    this.body = h("div", { class: "viz-body" }, this.stage, this.side);
    this.stepNo = h("div", { class: "step-no" });
    this.msg = h("div", { class: "msg" });
    this.caption = h("div", { class: "caption" }, this.stepNo, this.msg);

    this.btnReset = h("button", { class: "btn sm", title: "Reset (R)", onclick: () => this.reset() }, "⟲ Reset");
    this.btnPrev = h("button", { class: "btn sm", title: "Previous step (←)", onclick: () => this.prev() }, "◀ Prev");
    this.btnPlay = h("button", { class: "btn sm primary", title: "Play / pause (Space)", onclick: () => this.toggle() }, "▶ Play");
    this.btnNext = h("button", { class: "btn sm", title: "Next step (→)", onclick: () => this.next() }, "Next ▶");
    this.scrub = h("input", { type: "range", class: "scrub", min: 0, max: 0, value: 0, "aria-label": "Step" });
    this.scrub.addEventListener("input", () => { this.pause(); this.go(Number(this.scrub.value)); });
    const speedInput = h("input", { type: "range", min: 1, max: 10, value: this.speed, "aria-label": "Speed" });
    speedInput.addEventListener("input", () => {
      this.speed = Number(speedInput.value);
      localStorage.setItem("studio.speed", this.speed);
      if (this.timer) { this.pause(); this.play(); }
    });
    this.transport = h("div", { class: "transport" },
      this.btnReset, this.btnPrev, this.btnPlay, this.btnNext, this.scrub,
      h("label", { class: "speed" }, "Speed", speedInput));

    this.root = h("div", { class: "viz" }, this.toolbar, this.body, this.caption, this.transport);
    host.append(this.root);
    this.onReset = null;
    this.setPseudo(pseudo, pseudoTitle);
    Player.current = this;
  }

  setPseudo(lines, title) {
    if (title) this.pseudoTitle.textContent = title;
    this.pseudoLines = lines || [];
    this.pseudoEl.replaceChildren(...this.pseudoLines.map((line) => h("span", { class: "pl" }, line || " ")));
    this.body.classList.toggle("no-pseudo", !lines && !this.keepSide);
  }

  /** Replace all frames (algorithm mode). */
  load(frames, { autoplay = false } = {}) {
    this.pause();
    this.frames = frames.length ? frames : [{ msg: "Nothing to show yet." }];
    this.index = 0;
    this.show();
    if (autoplay) this.play();
  }

  /** Append frames for a new operation and play through them (data-structure mode). */
  append(frames) {
    if (!frames.length) return;
    this.pause();
    const start = this.frames.length;
    this.frames.push(...frames);
    this.go(start);
    if (frames.length > 1) this.play();
  }

  go(index) {
    this.index = Math.max(0, Math.min(index, this.frames.length - 1));
    this.show();
  }

  show() {
    const frame = this.frames[this.index];
    if (!frame) return;
    if (frame.pseudo && frame.pseudo !== this.pseudoLines) this.setPseudo(frame.pseudo, frame.pseudoTitle);
    this.stage.replaceChildren();
    this.renderFn(frame, this.stage);
    const lines = frame.line === undefined || frame.line === null ? [] : [].concat(frame.line);
    [...this.pseudoEl.children].forEach((node, i) => node.classList.toggle("on", lines.includes(i)));
    const active = this.pseudoEl.children[lines[0]];
    if (active) {
      const top = active.offsetTop - this.pseudoEl.offsetTop;
      if (top < this.pseudoEl.scrollTop || top > this.pseudoEl.scrollTop + this.pseudoEl.clientHeight - 30) {
        this.pseudoEl.scrollTop = top - 40;
      }
    }
    const vars = frame.vars || {};
    this.varsEl.replaceChildren(...Object.entries(vars).map(([k, v]) =>
      h("span", { class: "var" }, h("i", null, k + " = "), v === null || v === undefined ? "–" : String(v))));
    this.varsEl.style.display = Object.keys(vars).length ? "" : "none";
    this.stepNo.textContent = `${this.index + 1} / ${this.frames.length}`;
    this.msg.innerHTML = frame.msg || "";
    this.scrub.max = Math.max(0, this.frames.length - 1);
    this.scrub.value = this.index;
    this.btnPrev.disabled = this.index === 0;
    this.btnNext.disabled = this.index >= this.frames.length - 1;
  }

  next() { this.pause(); this.go(this.index + 1); }
  prev() { this.pause(); this.go(this.index - 1); }

  play() {
    if (this.timer) return;
    if (this.index >= this.frames.length - 1) this.go(0);
    this.btnPlay.textContent = "❚❚ Pause";
    const tick = () => {
      if (this.index >= this.frames.length - 1) { this.pause(); return; }
      this.go(this.index + 1);
      this.timer = setTimeout(tick, SPEEDS[this.speed - 1]);
    };
    this.timer = setTimeout(tick, SPEEDS[this.speed - 1]);
  }

  pause() {
    clearTimeout(this.timer);
    this.timer = null;
    this.btnPlay.textContent = "▶ Play";
  }

  toggle() { this.timer ? this.pause() : this.play(); }

  reset() {
    this.pause();
    if (this.onReset) this.onReset();
    else this.go(0);
  }

  destroy() {
    this.pause();
    if (Player.current === this) Player.current = null;
  }
}
Player.current = null;

/* ------------------------------------------------------------------ */
/* Renderers                                                           */
/* ------------------------------------------------------------------ */

/**
 * Array of cells. items: [{ v, cls, top, bottom }], v === undefined → empty slot.
 * opts: { indices: true, small: false, emptyText: "" }
 */
function renderCells(items, { indices = true, small = false, emptyText = "", startIndex = 0 } = {}) {
  return h("div", { class: "cells" }, items.map((item, i) => {
    const empty = item.v === undefined || item.v === null || item.v === "";
    return h("div", { class: "cell-col" + (small ? " sm" : "") },
      h("div", { class: "cell-ptr top" }, item.top || ""),
      h("div", { class: "cell " + (empty ? (item.v === null ? "null" : "empty") : "") + " " + (item.cls || "") },
        empty ? (item.v === null ? "null" : emptyText) : String(item.v)),
      indices ? h("div", { class: "cell-idx" }, String(i + startIndex)) : null,
      h("div", { class: "cell-ptr" }, item.bottom || ""));
  }));
}

function stats(pairs) {
  return h("div", { class: "stat-row" }, pairs.map(([k, v]) =>
    h("div", { class: "stat" }, h("div", { class: "k" }, k), h("div", { class: "v" }, String(v)))));
}

function legend(entries) {
  return h("div", { class: "legend" }, entries.map(([cls, label]) => h("span", null, h("i", { class: "sw-" + cls }), label)));
}

function labeled(label, node) {
  return h("div", null, h("div", { class: "row-label" }, label), node);
}

/**
 * Binary tree to SVG. root: { v, left, right, cls, label, sub } (plain objects).
 * x positions from in-order rank, y from depth.
 */
function renderBinaryTree(root, { nodeR = 20, gapX = 46, gapY = 66, emptyText = "Empty tree" } = {}) {
  if (!root) return h("div", { class: "empty-state" }, emptyText);
  const placed = [];
  let rank = 0;
  let maxDepth = 0;
  (function walk(node, depth) {
    if (!node) return;
    walk(node.left, depth + 1);
    node._x = rank++;
    node._d = depth;
    maxDepth = Math.max(maxDepth, depth);
    placed.push(node);
    walk(node.right, depth + 1);
  })(root, 0);
  const width = Math.max(rank * gapX + 40, 200);
  const height = (maxDepth + 1) * gapY + 30;
  const px = (n) => 20 + gapX / 2 + n._x * gapX;
  const py = (n) => 30 + n._d * gapY;
  const svg = S("svg", { class: "viz-svg", viewBox: `0 0 ${width} ${height}`, style: { maxWidth: width + "px", height: height + "px" } });
  for (const node of placed) {
    for (const child of [node.left, node.right]) {
      if (child) svg.append(S("line", { class: "edge " + (child.edgeCls || ""), x1: px(node), y1: py(node), x2: px(child), y2: py(child) }));
    }
  }
  for (const node of placed) {
    const g = S("g");
    g.append(S("circle", { class: "node-c " + (node.cls || ""), cx: px(node), cy: py(node), r: nodeR }));
    g.append(S("text", { class: "node-t", x: px(node), y: py(node) }, String(node.v)));
    if (node.label) g.append(S("text", { class: "node-label", x: px(node), y: py(node) - nodeR - 7 }, node.label));
    if (node.sub !== undefined) g.append(S("text", { class: "node-sub", x: px(node), y: py(node) + nodeR + 14 }, String(node.sub)));
    svg.append(g);
  }
  return svg;
}

/** General forest renderer. nodes: [{ id, parent }], each root has parent === id. */
function renderForest(nodes, { cls = {}, sub = {}, edgeCls = {}, nodeR = 19, gapX = 50, gapY = 70 } = {}) {
  const children = new Map(nodes.map((n) => [n.id, []]));
  const roots = [];
  for (const n of nodes) (n.parent === n.id ? roots : children.get(n.parent)).push(n.id);
  const pos = new Map();
  let col = 0;
  let maxDepth = 0;
  function layout(id, depth) {
    maxDepth = Math.max(maxDepth, depth);
    const kids = children.get(id);
    if (!kids.length) { pos.set(id, { x: col++, d: depth }); return; }
    kids.forEach((k) => layout(k, depth + 1));
    const xs = kids.map((k) => pos.get(k).x);
    pos.set(id, { x: (Math.min(...xs) + Math.max(...xs)) / 2, d: depth });
  }
  roots.forEach((r) => { layout(r, 0); col += 0.6; });
  const width = Math.max(col * gapX + 30, 200);
  const height = (maxDepth + 1) * gapY + 30;
  const px = (id) => 25 + gapX / 2 + pos.get(id).x * gapX;
  const py = (id) => 30 + pos.get(id).d * gapY;
  const svg = S("svg", { class: "viz-svg", viewBox: `0 0 ${width} ${height}`, style: { maxWidth: width + "px", height: height + "px" } });
  for (const n of nodes) {
    if (n.parent !== n.id) svg.append(S("line", { class: "edge " + (edgeCls[n.id] || ""), x1: px(n.id), y1: py(n.id), x2: px(n.parent), y2: py(n.parent) }));
  }
  for (const n of nodes) {
    svg.append(S("circle", { class: "node-c " + (cls[n.id] || ""), cx: px(n.id), cy: py(n.id), r: nodeR }));
    svg.append(S("text", { class: "node-t", x: px(n.id), y: py(n.id) }, String(n.id)));
    if (sub[n.id] !== undefined) svg.append(S("text", { class: "node-sub", x: px(n.id), y: py(n.id) + nodeR + 14 }, String(sub[n.id])));
  }
  return svg;
}

/**
 * Graph renderer. nodes: [{ id, x, y }] in a 0..1 box; edges: [{ u, v, w }].
 * opts: { directed, weighted, nodeCls: {id: cls}, edgeCls: {"u-v": cls}, sub: {id: text} }
 */
function renderGraph(nodes, edges, { directed = false, weighted = false, nodeCls = {}, edgeCls = {}, sub = {}, width = 640, height = 380 } = {}) {
  const R = 20;
  const pad = 40;
  const X = (n) => pad + n.x * (width - 2 * pad);
  const Y = (n) => pad + n.y * (height - 2 * pad);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const svg = S("svg", { class: "viz-svg", viewBox: `0 0 ${width} ${height}`, style: { maxWidth: width + "px" } });
  const defs = S("defs");
  for (const state of ["", "active", "compare", "done"]) {
    const marker = S("marker", { id: "arrow-" + (state || "base"), viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" });
    const color = { "": "var(--border-strong)", active: "var(--st-active)", compare: "var(--st-compare)", done: "var(--st-done)" }[state];
    marker.append(S("path", { d: "M 0 0 L 10 5 L 0 10 z", style: { fill: color } }));
    defs.append(marker);
  }
  svg.append(defs);
  const seen = new Set();
  for (const e of edges) {
    const a = byId.get(e.u), b = byId.get(e.v);
    if (!a || !b) continue;
    const key = directed ? `${e.u}-${e.v}` : [e.u, e.v].sort((p, q) => p - q).join("-");
    const reverse = directed && seen.has(`${e.v}-${e.u}`);
    seen.add(`${e.u}-${e.v}`);
    const cls = edgeCls[key] || (directed ? "" : edgeCls[`${e.v}-${e.u}`]) || "";
    const x1 = X(a), y1 = Y(a), x2 = X(b), y2 = Y(b);
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
    // curve directed edges that have a reverse twin
    const bend = directed && (reverse || edges.some((o) => o.u === e.v && o.v === e.u)) ? 18 : 0;
    const sx = x1 + ux * R, sy = y1 + uy * R;
    const ex = x2 - ux * (R + (directed ? 3 : 0)), ey = y2 - uy * (R + (directed ? 3 : 0));
    const mx = (sx + ex) / 2 - uy * bend, my = (sy + ey) / 2 + ux * bend;
    const path = S("path", { class: "edge " + cls, d: `M ${sx} ${sy} Q ${mx} ${my} ${ex} ${ey}` });
    if (directed) path.setAttribute("marker-end", `url(#arrow-${["active", "compare", "done"].includes(cls) ? cls : "base"})`);
    svg.append(path);
    if (weighted) {
      const lx = (sx + 2 * mx + ex) / 4, ly = (sy + 2 * my + ey) / 4;
      svg.append(S("circle", { class: "edge-w-bg", cx: lx, cy: ly, r: 10 }));
      svg.append(S("text", { class: "edge-w", x: lx, y: ly }, String(e.w)));
    }
  }
  for (const n of nodes) {
    svg.append(S("circle", { class: "node-c " + (nodeCls[n.id] || ""), cx: X(n), cy: Y(n), r: R }));
    svg.append(S("text", { class: "node-t", x: X(n), y: Y(n) }, String(n.id)));
    if (sub[n.id] !== undefined) svg.append(S("text", { class: "node-label", x: X(n), y: Y(n) - R - 8 }, String(sub[n.id])));
  }
  return svg;
}

/** Deterministic force-directed layout into a 0..1 box. */
function layoutGraph(ids, edges) {
  const n = ids.length;
  const pos = new Map(ids.map((id, i) => [id, {
    x: 0.5 + 0.4 * Math.cos((2 * Math.PI * i) / n - Math.PI / 2),
    y: 0.5 + 0.4 * Math.sin((2 * Math.PI * i) / n - Math.PI / 2),
  }]));
  if (n <= 2) return pos;
  const k = 0.9 / Math.sqrt(n);
  for (let iter = 0; iter < 400; iter++) {
    const temp = 0.08 * (1 - iter / 400) + 0.002;
    const disp = new Map(ids.map((id) => [id, { x: 0, y: 0 }]));
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = pos.get(ids[i]), b = pos.get(ids[j]);
        let dx = a.x - b.x, dy = a.y - b.y;
        const d = Math.max(Math.hypot(dx, dy), 0.01);
        const f = (k * k) / d;
        dx /= d; dy /= d;
        disp.get(ids[i]).x += dx * f; disp.get(ids[i]).y += dy * f;
        disp.get(ids[j]).x -= dx * f; disp.get(ids[j]).y -= dy * f;
      }
    }
    for (const e of edges) {
      const a = pos.get(e.u), b = pos.get(e.v);
      if (!a || !b || e.u === e.v) continue;
      let dx = a.x - b.x, dy = a.y - b.y;
      const d = Math.max(Math.hypot(dx, dy), 0.01);
      const f = (d * d) / k;
      dx /= d; dy /= d;
      disp.get(e.u).x -= dx * f; disp.get(e.u).y -= dy * f;
      disp.get(e.v).x += dx * f; disp.get(e.v).y += dy * f;
    }
    for (const id of ids) {
      const p = pos.get(id), d = disp.get(id);
      const len = Math.max(Math.hypot(d.x, d.y), 1e-9);
      p.x += (d.x / len) * Math.min(len, temp);
      p.y += (d.y / len) * Math.min(len, temp);
      // gentle pull to centre keeps components together
      p.x += (0.5 - p.x) * 0.01; p.y += (0.5 - p.y) * 0.01;
    }
  }
  // normalise into the box
  const xs = [...pos.values()].map((p) => p.x), ys = [...pos.values()].map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  for (const p of pos.values()) {
    p.x = maxX - minX < 1e-6 ? 0.5 : (p.x - minX) / (maxX - minX);
    p.y = maxY - minY < 1e-6 ? 0.5 : (p.y - minY) / (maxY - minY);
  }
  return pos;
}

/** Toolbar helpers */
function numInput(value, cls = "narrow", placeholder = "") {
  return h("input", { class: "input " + cls, value, placeholder, spellcheck: "false" });
}
function btn(label, onclick, cls = "") {
  return h("button", { class: "btn sm " + cls, onclick }, label);
}
function seg(options, current, onchange) {
  const wrap = h("div", { class: "seg" });
  const render = (value) => {
    wrap.replaceChildren(...options.map(([key, label]) =>
      h("button", { class: key === value ? "on" : "", onclick: () => { render(key); onchange(key); } }, label)));
  };
  render(current);
  wrap.set = render;
  return wrap;
}
function onEnter(input, fn) {
  input.addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); fn(); } });
}

window.VIZ = window.VIZ || {};
