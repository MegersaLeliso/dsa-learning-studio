/* Visualizer: hash tables (separate chaining and open addressing / linear probing). */
"use strict";

/** Java's hashCode for Integer and String keys (32-bit signed). */
function javaHash(key) {
  if (typeof key === "number") return key | 0;
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (Math.imul(31, hash) + key.charCodeAt(i)) | 0;
  return hash;
}
const parseKey = (text) => (/^-?\d{1,9}$/.test(text.trim()) ? Number(text.trim()) : text.trim().slice(0, 12));
const showKey = (k) => (typeof k === "number" ? String(k) : `"${esc(k)}"`);
const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));

VIZ.hashtable = {
  mount(host) {
    const CHAIN = [
      "put(key, value):              // SeparateChaining",
      "  index = (key.hashCode() & 0x7FFFFFFF) % capacity",
      "  for entry in table[index]:",
      "    if entry.key == key: entry.value = value; return",
      "  table[index].add(new Entry(key, value))",
      "  if ++size > threshold: resizeTable()",
      "",
      "get(key):",
      "  index = hash(key) % capacity",
      "  for entry in table[index]:",
      "    if entry.key == key: return entry.value",
      "  return null",
      "",
      "remove(key): find in chain, unlink, size--",
      "",
      "resizeTable():",
      "  capacity *= 2",
      "  threshold = capacity * maxLoadFactor",
      "  re-insert every entry at hash % capacity",
    ];
    const OPEN = [
      "put(key, value):              // OpenAddressingBase",
      "  if usedBuckets >= threshold: resizeTable()",
      "  offset = (key.hashCode() & 0x7FFFFFFF) % capacity",
      "  for x = 0, 1, 2, …:",
      "    i = (offset + P(x)) % capacity",
      "    if keys[i] == TOMBSTONE: remember first (j)",
      "    else if keys[i] == null:",
      "      insert at j if a tombstone was seen, else i",
      "    else if keys[i] == key: update value; return",
      "",
      "get(key): same probe sequence; null ⇒ not found",
      "",
      "remove(key):",
      "  probe until key found → keys[i] = TOMBSTONE",
      "  (null would cut other keys' probe chains)",
      "",
      "resizeTable(): capacity = 2·capacity + 1,",
      "  adjust so gcd(17, capacity) == 1, reinsert",
    ];
    let mode = "chain", probeK = 17, model;
    const player = new Player(host, { render, pseudo: CHAIN, pseudoTitle: "Separate chaining" });
    const keyIn = numInput("cat", "mid", "key");
    const valIn = numInput("1", "narrow", "value");
    const modeSeg = seg([["chain", "Separate chaining"], ["open", "Linear probing"]], mode, (m) => { mode = m; player.reset(); });
    const probeSeg = seg([["17", "P(x) = 17·x  (repo)"], ["1", "P(x) = x"]], "17", (k) => { probeK = Number(k); if (mode === "open") player.reset(); });
    player.toolbar.append(modeSeg, probeSeg, h("span", { class: "sep" }),
      h("label", { class: "field" }, "key", keyIn), h("label", { class: "field" }, "value", valIn),
      btn("put", () => put(), "primary"), btn("get", () => get()), btn("remove", () => remove()),
      h("span", { class: "sep" }), btn("Insert sample words", () => sample()));
    onEnter(keyIn, put);

    const loadOf = () => (mode === "chain" ? model.size : model.used) / model.cap;
    const fr = (msg, line, extra = {}) => ({
      state: { mode, model: clone(model), ...extra }, msg, line,
      vars: { size: model.size, capacity: model.cap, threshold: model.threshold, "load factor": loadOf().toFixed(2), ...(mode === "open" ? { usedBuckets: model.used } : {}) },
    });
    const calcText = (key, idx) => {
      const hc = javaHash(key);
      return `hashCode(${showKey(key)}) = ${hc}  →  (${hc} & 0x7FFFFFFF) % ${model.cap} = ${idx}`;
    };
    const indexOf = (key) => (javaHash(key) & 0x7fffffff) % model.cap;

    /* ---------- separate chaining ---------- */
    function chainPut(key, value, frames) {
      const idx = indexOf(key);
      frames.push(fr(`<b>put(${showKey(key)}, ${value})</b>: hash the key to pick a bucket.`, [0, 1], { calc: calcText(key, idx), bucket: idx }));
      const chain = model.buckets[idx];
      for (let p = 0; p < chain.length; p++) {
        if (chain[p].k === key) {
          chain[p].v = value;
          frames.push(fr(`Key ${showKey(key)} already exists in bucket ${idx}: update its value to ${value}.`, 3, { calc: calcText(key, idx), bucket: idx, entry: [idx, p, "done"] }));
          return;
        }
        frames.push(fr(`Compare with ${showKey(chain[p].k)}: different key, keep walking the chain.`, 2, { calc: calcText(key, idx), bucket: idx, entry: [idx, p, "compare"] }));
      }
      chain.push({ k: key, v: value });
      model.size++;
      frames.push(fr(chain.length > 1 ? `<b>Collision!</b> Bucket ${idx} already has ${chain.length - 1} entr${chain.length > 2 ? "ies" : "y"}, so append to its chain.` : `Bucket ${idx} was empty: add the entry.`, 4, { calc: calcText(key, idx), bucket: idx, entry: [idx, chain.length - 1, "active pop"] }));
      if (model.size > model.threshold) {
        frames.push(fr(`size ${model.size} &gt; threshold ${model.threshold} (capacity × 0.75), so the table is getting crowded. <b>Resize</b>.`, 5));
        const entries = model.buckets.flat();
        model.cap *= 2;
        model.threshold = Math.floor(model.cap * 0.75);
        model.buckets = Array.from({ length: model.cap }, () => []);
        for (const e of entries) model.buckets[indexOf(e.k)].push(e);
        frames.push(fr(`Capacity doubled to ${model.cap}. Every entry was <b>rehashed</b> (hash % ${model.cap}), so entries may land in different buckets. That costs O(n), but it's rare.`, [15, 16, 17, 18]));
      }
    }
    function chainGet(key, frames) {
      const idx = indexOf(key);
      frames.push(fr(`<b>get(${showKey(key)})</b>: hash to bucket ${idx}.`, [7, 8], { calc: calcText(key, idx), bucket: idx }));
      const chain = model.buckets[idx];
      for (let p = 0; p < chain.length; p++) {
        if (chain[p].k === key) { frames.push(fr(`Found ${showKey(key)} → <b>${chain[p].v}</b>. We only scanned one short chain, so O(1) on average.`, 10, { calc: calcText(key, idx), bucket: idx, entry: [idx, p, "done"] })); return; }
        frames.push(fr(`${showKey(chain[p].k)} ≠ ${showKey(key)}…`, 9, { calc: calcText(key, idx), bucket: idx, entry: [idx, p, "compare"] }));
      }
      frames.push(fr(`End of chain: ${showKey(key)} is <b>not present</b> (null).`, 11, { calc: calcText(key, idx), bucket: idx }));
    }
    function chainRemove(key, frames) {
      const idx = indexOf(key);
      frames.push(fr(`<b>remove(${showKey(key)})</b>: hash to bucket ${idx}.`, 13, { calc: calcText(key, idx), bucket: idx }));
      const chain = model.buckets[idx];
      const p = chain.findIndex((e) => e.k === key);
      if (p < 0) { frames.push(fr(`${showKey(key)} not found.`, 13, { bucket: idx })); return; }
      frames.push(fr(`Found it: unlink it from the chain.`, 13, { bucket: idx, entry: [idx, p, "active"] }));
      chain.splice(p, 1); model.size--;
      frames.push(fr(`Removed ${showKey(key)}.`, 13, { bucket: idx }));
    }

    /* ---------- open addressing ---------- */
    const TOMB = "\u2020";
    function adjust(cap) { while (gcd(17, cap) !== 1) cap++; return cap; }
    function openSlot(key) {
      // returns probe sequence (indices) and outcome for get/remove
      const offset = indexOf(key);
      const seq = [];
      for (let x = 0; x < model.cap * 2; x++) {
        const i = (offset + probeK * x) % model.cap;
        seq.push({ i, x });
        if (model.keys[i] === undefined || model.keys[i] === key) break;
      }
      return { offset, seq };
    }
    function openResize(frames) {
      const pairs = [];
      model.keys.forEach((k, i) => { if (k !== undefined && k !== TOMB) pairs.push([k, model.vals[i]]); });
      model.cap = adjust(2 * model.cap + 1);
      model.threshold = Math.floor(model.cap * 0.65);
      model.keys = new Array(model.cap).fill(undefined);
      model.vals = new Array(model.cap).fill(undefined);
      model.used = 0; model.size = 0;
      for (const [k, v] of pairs) {
        const off = indexOf(k);
        for (let x = 0; ; x++) { const i = (off + probeK * x) % model.cap; if (model.keys[i] === undefined) { model.keys[i] = k; model.vals[i] = v; break; } }
        model.used++; model.size++;
      }
      frames.push(fr(`Resized to capacity ${model.cap} (2c + 1, nudged so gcd(17, capacity) = 1, so every slot can be reached). All live keys reinserted; tombstones dropped.`, [16, 17]));
    }
    function openPut(key, value, frames) {
      if (model.used >= model.threshold) {
        frames.push(fr(`usedBuckets ${model.used} ≥ threshold ${model.threshold}: <b>resize first</b>. Open addressing slows down sharply as it fills.`, 1));
        openResize(frames);
      }
      const offset = indexOf(key);
      frames.push(fr(`<b>put(${showKey(key)}, ${value})</b>: hash to the starting slot.`, 2, { calc: calcText(key, offset), bucket: offset }));
      let j = -1;
      for (let x = 0; x < model.cap * 2; x++) {
        const i = (offset + probeK * x) % model.cap;
        const probeTxt = `x = ${x}: i = (${offset} + ${probeK === 1 ? "" : "17·"}${x}) % ${model.cap} = ${i}`;
        const k = model.keys[i];
        if (k === TOMB) {
          if (j < 0) j = i;
          frames.push(fr(`${probeTxt}. A <b>tombstone</b> (deleted marker). Remember it, but keep probing in case the key exists further along.`, [3, 4, 5], { calc: probeTxt, bucket: i }));
        } else if (k === undefined) {
          const at = j >= 0 ? j : i;
          model.keys[at] = key; model.vals[at] = value; model.size++;
          if (j < 0) model.used++;
          frames.push(fr(`${probeTxt}. Empty slot: insert ${showKey(key)} at index ${at}${j >= 0 ? " (reusing the tombstone)" : ""}.${x > 0 ? ` It took ${x} extra probe(s) because of collisions.` : ""}`, [6, 7], { calc: probeTxt, bucket: at, slot: [at, "active pop"] }));
          return;
        } else if (k === key) {
          model.vals[i] = value;
          frames.push(fr(`${probeTxt}. Same key: update its value to ${value}.`, 8, { calc: probeTxt, bucket: i, slot: [i, "done"] }));
          return;
        } else {
          frames.push(fr(`${probeTxt}. Occupied by ${showKey(k)}: <b>collision</b>, probe the next slot.`, [3, 4], { calc: probeTxt, bucket: i, slot: [i, "compare"] }));
        }
      }
    }
    function openFind(key, frames, removing) {
      const { offset, seq } = openSlot(key);
      frames.push(fr(`<b>${removing ? "remove" : "get"}(${showKey(key)})</b>: start at slot ${offset} and follow the same probe sequence.`, removing ? 12 : 10, { calc: calcText(key, offset), bucket: offset }));
      for (const { i, x } of seq) {
        const k = model.keys[i];
        const probeTxt = `x = ${x}: slot ${i}`;
        if (k === undefined) { frames.push(fr(`${probeTxt} is <b>null</b>, so the key isn't in the table.`, 10, { calc: probeTxt, bucket: i })); return; }
        if (k === key) {
          if (removing) {
            frames.push(fr(`${probeTxt}: found ${showKey(key)}. Replace it with a <b>tombstone</b>, not null.`, [12, 13, 14], { calc: probeTxt, bucket: i, slot: [i, "active"] }));
            model.keys[i] = TOMB; model.vals[i] = undefined; model.size--;
            frames.push(fr(`Removed. The tombstone keeps later keys in this probe chain reachable.`, 14, { bucket: i, slot: [i, "compare"] }));
          } else {
            frames.push(fr(`${probeTxt}: found ${showKey(key)} → <b>${model.vals[i]}</b>.`, 10, { calc: probeTxt, bucket: i, slot: [i, "done"] }));
          }
          return;
        }
        frames.push(fr(`${probeTxt} holds ${k === TOMB ? "a tombstone" : showKey(k)}, keep probing…`, 10, { calc: probeTxt, bucket: i, slot: [i, "compare"] }));
      }
    }

    /* ---------- ops ---------- */
    function readKV() {
      const key = parseKey(keyIn.value);
      if (key === "") { toast("Enter a key (word or number)"); return null; }
      const v = parseNumbers(valIn.value, { limit: 1 });
      return { key, value: v && v.length ? v[0] : 0 };
    }
    function put() {
      const kv = readKV(); if (!kv) return;
      const frames = [];
      mode === "chain" ? chainPut(kv.key, kv.value, frames) : openPut(kv.key, kv.value, frames);
      player.append(frames);
      valIn.value = String(Number(valIn.value || 0) + 1);
    }
    function get() {
      const kv = readKV(); if (!kv) return;
      const frames = [];
      mode === "chain" ? chainGet(kv.key, frames) : openFind(kv.key, frames, false);
      player.append(frames);
    }
    function remove() {
      const kv = readKV(); if (!kv) return;
      const frames = [];
      mode === "chain" ? chainRemove(kv.key, frames) : openFind(kv.key, frames, true);
      player.append(frames);
    }
    function sample() {
      const words = ["cat", "dog", "owl", "bee", "elk", "fox"];
      const frames = [];
      words.forEach((w, i) => (mode === "chain" ? chainPut(w, i + 1, frames) : openPut(w, i + 1, frames)));
      player.append(frames);
    }

    function render(f, stage) {
      const { model: m, calc, bucket, entry, slot } = f.state;
      const load = (f.state.mode === "chain" ? m.size : m.used) / m.cap;
      const maxLF = f.state.mode === "chain" ? 0.75 : 0.65;
      stage.append(h("div", { style: { display: "flex", gap: "22px", alignItems: "center", flexWrap: "wrap" } },
        stats([["size", m.size], ["capacity", m.cap], ["threshold", m.threshold]]),
        h("div", null, h("div", { class: "row-label" }, `load factor ${load.toFixed(2)} (max ${maxLF})`),
          h("div", { class: "lf-bar" }, h("span", { style: { width: Math.min(load / 1, 1) * 100 + "%", background: load > maxLF ? "var(--st-danger)" : "" } }), h("i", { style: { left: maxLF * 100 + "%" } })))));
      stage.append(h("div", { class: "hash-calc" }, calc || "Enter a key and press put / get / remove."));
      const list = h("div", { class: "buckets" });
      for (let i = 0; i < m.cap; i++) {
        const row = h("div", { class: "bucket" }, h("div", { class: "bucket-idx " + (bucket === i ? "active" : "") }, String(i)));
        if (f.state.mode === "chain") {
          const chain = m.buckets[i];
          if (!chain.length) row.append(h("span", { class: "chain-arrow" }, "→"), h("span", { class: "muted", style: { fontSize: "12px" } }, "null"));
          chain.forEach((e, p) => {
            const cls = entry && entry[0] === i && entry[1] === p ? entry[2] : "";
            row.append(h("span", { class: "chain-arrow" }, "→"), h("div", { class: "entry " + cls }, h("span", { class: "k" }, typeof e.k === "number" ? String(e.k) : e.k), h("span", { class: "v" }, " : " + e.v)));
          });
        } else {
          const k = m.keys[i];
          const cls = slot && slot[0] === i ? slot[1] : "";
          row.append(h("span", { class: "chain-arrow" }, ""));
          if (k === undefined) row.append(h("div", { class: "entry empty " + cls }, "null"));
          else if (k === TOMB) row.append(h("div", { class: "entry tomb " + cls }, "† tombstone"));
          else row.append(h("div", { class: "entry " + cls }, h("span", { class: "k" }, typeof k === "number" ? String(k) : k), h("span", { class: "v" }, " : " + m.vals[i])));
        }
        list.append(row);
      }
      stage.append(labeled(f.state.mode === "chain" ? "buckets (each holds a linked list)" : "slots (one key each)", list));
    }

    player.onReset = () => {
      if (mode === "chain") {
        model = { cap: 3, threshold: 2, size: 0, buckets: [[], [], []] };
        player.setPseudo(CHAIN, "Separate chaining");
        player.load([fr("HashTableSeparateChaining starts with capacity 3 and max load factor 0.75. Keys that hash to the same bucket share a chain. Try <b>Insert sample words</b>.", null)]);
      } else {
        model = { cap: 7, threshold: Math.floor(7 * 0.65), size: 0, used: 0, keys: new Array(7).fill(undefined), vals: new Array(7).fill(undefined) };
        player.setPseudo(OPEN, "Linear probing");
        player.load([fr(`HashTableLinearProbing starts with capacity 7 and load factor 0.65. On a collision it probes slot offset + P(x) for x = 1, 2, …, with P(x) = ${probeK === 17 ? "17·x in the reference repo" : "x (textbook)"}.`, null)]);
      }
    };
    player.onReset();
    return player;
  },
};
