/* Visualizers: sorting algorithms and binary search. */
"use strict";

VIZ.sorting = {
  mount(host, opts = {}) {
    const PSEUDO = {
      bubble: [
        "bubbleSort(ar):                // BubbleSort",
        "  do:",
        "    sorted = true",
        "    for i = 1 .. n-1:",
        "      if ar[i] < ar[i-1]:",
        "        swap(ar, i-1, i)",
        "        sorted = false",
        "  while !sorted",
      ],
      selection: [
        "selectionSort(ar):             // SelectionSort",
        "  for i = 0 .. n-2:",
        "    swapIndex = i",
        "    for j = i+1 .. n-1:",
        "      if ar[j] < ar[swapIndex]: swapIndex = j",
        "    swap(ar, i, swapIndex)",
      ],
      insertion: [
        "insertionSort(ar):             // InsertionSort",
        "  for i = 1 .. n-1:",
        "    for j = i; j > 0 && ar[j] < ar[j-1]; j--:",
        "      swap(ar, j-1, j)",
      ],
      merge: [
        "mergesort(ar):                 // MergeSort",
        "  if n <= 1: return ar",
        "  left  = mergesort(ar[0 .. n/2))",
        "  right = mergesort(ar[n/2 .. n))",
        "  return merge(left, right)",
        "",
        "merge(a1, a2):",
        "  for i = 0 .. n1+n2-1:",
        "    if a1 exhausted: take a2[i2++]",
        "    else if a2 exhausted: take a1[i1++]",
        "    else take the smaller of a1[i1], a2[i2]",
      ],
      quick: [
        "quicksort(ar, lo, hi):         // QuickSort (Hoare)",
        "  if lo < hi:",
        "    p = partition(ar, lo, hi)",
        "    quicksort(ar, lo, p)",
        "    quicksort(ar, p+1, hi)",
        "",
        "partition(ar, lo, hi):",
        "  pivot = ar[lo]",
        "  i = lo - 1, j = hi + 1",
        "  loop:",
        "    do i++ while ar[i] < pivot",
        "    do j-- while ar[j] > pivot",
        "    if i < j: swap(ar, i, j)",
        "    else: return j",
      ],
      heap: [
        "heapsort(ar):                  // Heapsort",
        "  // 1. build a max-heap in place",
        "  for i = n/2 - 1 down to 0: sink(ar, n, i)",
        "  // 2. repeatedly move the max to the end",
        "  for end = n-1 down to 1:",
        "    swap(ar, 0, end)",
        "    sink(ar, end, 0)",
        "",
        "sink(ar, n, i): swap ar[i] with its larger",
        "  child while that child is bigger",
      ],
    };
    const NAMES = { bubble: "Bubble sort", selection: "Selection sort", insertion: "Insertion sort", merge: "Merge sort", quick: "Quicksort", heap: "Heapsort" };
    let algo = opts.algo || "bubble";
    let input = [38, 27, 43, 3, 9, 82, 10, 55, 19, 71, 4, 64];
    const player = new Player(host, { render, pseudo: PSEUDO[algo], pseudoTitle: NAMES[algo] });
    const arrIn = numInput(input.join(" "), "wide");
    const algoSeg = seg(Object.entries(NAMES).map(([k, v]) => [k, v.replace(" sort", "").replace("sort", "")]), algo, (a) => { algo = a; run(); });
    player.toolbar.append(algoSeg, h("span", { class: "sep" }),
      h("label", { class: "field" }, "array", arrIn), btn("Sort ▶", () => { if (read()) run(true); }, "primary"),
      btn("Random", () => { input = randomInts(14, 2, 99); arrIn.value = input.join(" "); run(); }),
      btn("Nearly sorted", () => { input = Array.from({ length: 14 }, (_, i) => (i + 1) * 6); for (let k = 0; k < 2; k++) { const a = Math.floor(Math.random() * 14), b = Math.floor(Math.random() * 14); [input[a], input[b]] = [input[b], input[a]]; } arrIn.value = input.join(" "); run(); }),
      btn("Reversed", () => { input = Array.from({ length: 14 }, (_, i) => (14 - i) * 6); arrIn.value = input.join(" "); run(); }));
    onEnter(arrIn, () => { if (read()) run(true); });

    function read() {
      const v = parseNumbers(arrIn.value, { min: 0, max: 999, limit: 40 });
      if (!v || v.length < 2) { toast("Enter 2–40 numbers between 0 and 999"); return false; }
      input = v;
      return true;
    }

    function run(autoplay = false) {
      player.setPseudo(PSEUDO[algo], NAMES[algo]);
      const a = input.slice();
      const frames = [];
      const C = { cmp: 0, wr: 0 };
      const sortedSet = new Set();
      const F = (msg, line, cls = {}, extra = {}) => {
        const all = {};
        sortedSet.forEach((i) => (all[i] = "done"));
        Object.assign(all, cls);
        frames.push({ state: { a: a.slice(), cls: all, ...extra }, msg, line, vars: { comparisons: C.cmp, "swaps/writes": C.wr, ...(extra.vars || {}) } });
      };
      const swap = (i, j) => { [a[i], a[j]] = [a[j], a[i]]; C.wr++; };
      F(`${NAMES[algo]} on ${a.length} elements. Press <b>Play</b> or <b>Next</b>.`, 0);

      if (algo === "bubble") {
        let sorted, pass = 0, end = a.length;
        do {
          sorted = true; pass++;
          for (let i = 1; i < end; i++) {
            C.cmp++;
            if (a[i] < a[i - 1]) {
              F(`Pass ${pass}: ${a[i - 1]} &gt; ${a[i]}, out of order, so swap.`, [4, 5], { [i - 1]: "compare", [i]: "compare" }, { marks: { [i - 1]: "i-1", [i]: "i" } });
              swap(i - 1, i); sorted = false;
              F(`Swapped.`, [5, 6], { [i - 1]: "active", [i]: "active" });
            } else {
              F(`Pass ${pass}: ${a[i - 1]} ≤ ${a[i]}, already in order.`, [3, 4], { [i - 1]: "compare", [i]: "compare" }, { marks: { [i - 1]: "i-1", [i]: "i" } });
            }
          }
          end--; sortedSet.add(end);
          F(`End of pass ${pass}: the largest remaining value has <b>bubbled</b> to index ${end}.${sorted ? " No swaps this pass, so the array is sorted!" : ""}`, 7);
        } while (!sorted);
        for (let i = 0; i < a.length; i++) sortedSet.add(i);
      } else if (algo === "selection") {
        for (let i = 0; i < a.length - 1; i++) {
          let s = i;
          F(`Find the minimum of ar[${i}..${a.length - 1}] and put it at index ${i}.`, [1, 2], { [i]: "pointer" }, { marks: { [i]: "i" } });
          for (let j = i + 1; j < a.length; j++) {
            C.cmp++;
            const better = a[j] < a[s];
            F(`Compare ar[${j}] = ${a[j]} with the current min ${a[s]}${better ? ": new minimum!" : "."}`, better ? 4 : 3, { [s]: "pointer", [j]: "compare" }, { marks: { [i]: "i", [j]: "j", [s]: "min" } });
            if (better) s = j;
          }
          if (s !== i) { swap(i, s); F(`Swap the minimum ${a[i]} into position ${i}.`, 5, { [i]: "active", [s]: "active" }); }
          sortedSet.add(i);
        }
        sortedSet.add(a.length - 1);
      } else if (algo === "insertion") {
        sortedSet.add(0);
        for (let i = 1; i < a.length; i++) {
          F(`Take ar[${i}] = ${a[i]} and insert it into the sorted prefix ar[0..${i - 1}].`, 1, { [i]: "pointer" }, { marks: { [i]: "i" } });
          let j = i;
          while (j > 0) {
            C.cmp++;
            if (a[j] < a[j - 1]) {
              F(`${a[j]} &lt; ${a[j - 1]}: swap left.`, [2, 3], { [j]: "active", [j - 1]: "compare" }, { marks: { [j]: "j" } });
              swap(j - 1, j); j--;
            } else {
              F(`${a[j]} ≥ ${a[j - 1]}: it's in place.`, 2, { [j]: "done", [j - 1]: "compare" }, { marks: { [j]: "j" } });
              break;
            }
          }
          for (let k = 0; k <= i; k++) sortedSet.add(k);
        }
      } else if (algo === "merge") {
        (function ms(lo, hi, depth) {
          if (hi - lo <= 1) { if (hi - lo === 1) F(`[${lo}] is a single element, which is already sorted (base case).`, 1, { [lo]: "pointer" }, { range: [lo, hi - 1], vars: { depth } }); return; }
          const mid = lo + Math.floor((hi - lo) / 2);
          F(`Split [${lo}..${hi - 1}] into [${lo}..${mid - 1}] and [${mid}..${hi - 1}].`, [2, 3], {}, { range: [lo, hi - 1], split: mid, vars: { depth } });
          ms(lo, mid, depth + 1);
          ms(mid, hi, depth + 1);
          const L = a.slice(lo, mid), R = a.slice(mid, hi);
          let i1 = 0, i2 = 0;
          F(`Merge the sorted halves [${L.join(", ")}] and [${R.join(", ")}].`, [4, 6], {}, { range: [lo, hi - 1], aux: { L, R, i1, i2 }, vars: { depth } });
          for (let k = lo; k < hi; k++) {
            let take, line;
            if (i1 === L.length) { take = R[i2++]; line = 8; }
            else if (i2 === R.length) { take = L[i1++]; line = 9; }
            else { C.cmp++; if (L[i1] < R[i2]) take = L[i1++]; else take = R[i2++]; line = 10; }
            a[k] = take; C.wr++;
            F(`Write ${take} to index ${k}.`, [7, line], { [k]: "active" }, { range: [lo, hi - 1], aux: { L, R, i1, i2 }, vars: { depth, k } });
          }
          if (lo === 0 && hi === a.length) for (let k = 0; k < a.length; k++) sortedSet.add(k);
        })(0, a.length, 0);
      } else if (algo === "quick") {
        (function qs(lo, hi, depth) {
          if (lo >= hi) { if (lo === hi) sortedSet.add(lo); return; }
          const pivot = a[lo];
          F(`Partition [${lo}..${hi}] around pivot <b>${pivot}</b> (the first element, as in the reference repo's Hoare scheme).`, [1, 2, 6, 7, 8], { [lo]: "pointer" }, { range: [lo, hi], vars: { depth, pivot } });
          let i = lo - 1, j = hi + 1, p;
          for (;;) {
            do { i++; C.cmp++; } while (a[i] < pivot);
            do { j--; C.cmp++; } while (a[j] > pivot);
            F(`i stops at ${a[i]} (≥ pivot) and j stops at ${a[j]} (≤ pivot).`, [10, 11], { [i]: "compare", [j]: "compare" }, { range: [lo, hi], marks: { [i]: "i", [j]: "j" }, vars: { depth, pivot, i, j } });
            if (i < j) {
              swap(i, j);
              F(`i &lt; j, so swap them. Smaller values go left, larger go right.`, 12, { [i]: "active", [j]: "active" }, { range: [lo, hi], marks: { [i]: "i", [j]: "j" }, vars: { depth, pivot, i, j } });
            } else { p = j; break; }
          }
          F(`Pointers crossed: return p = ${p}. Every value in [${lo}..${p}] ≤ every value in [${p + 1}..${hi}].`, 13, { [p]: "pointer" }, { range: [lo, hi], split: p + 1, vars: { depth, p } });
          qs(lo, p, depth + 1);
          qs(p + 1, hi, depth + 1);
        })(0, a.length - 1, 0);
        for (let k = 0; k < a.length; k++) sortedSet.add(k);
      } else if (algo === "heap") {
        const n = a.length;
        const sink = (size, i, phase) => {
          for (;;) {
            const l = 2 * i + 1, r = 2 * i + 2;
            let big = i;
            if (l < size) { C.cmp++; if (a[l] > a[big]) big = l; }
            if (r < size) { C.cmp++; if (a[r] > a[big]) big = r; }
            if (big === i) return;
            F(`${phase}: child ${a[big]} &gt; parent ${a[i]}, so sink the parent.`, 8, { [i]: "compare", [big]: "compare" }, { marks: { [i]: "i" } });
            swap(i, big);
            i = big;
          }
        };
        for (let i = Math.floor(n / 2) - 1; i >= 0; i--) { F(`Build max-heap: sink index ${i}.`, 2, { [i]: "pointer" }); sink(n, i, "Build heap"); }
        F(`Max-heap built: the largest value (${a[0]}) is at index 0.`, 2, { 0: "active" });
        for (let end = n - 1; end > 0; end--) {
          swap(0, end); sortedSet.add(end);
          F(`Swap max ${a[end]} to its final position ${end}.`, [4, 5], { 0: "active", [end]: "done" });
          sink(end, 0, "Restore heap");
        }
        sortedSet.add(0);
      }
      F(`Sorted! ${C.cmp} comparisons and ${C.wr} swaps/writes for n = ${a.length}.`, null);
      player.load(frames, { autoplay });
    }

    function render(f, stage) {
      const s = f.state;
      const max = Math.max(...s.a, 1);
      const bars = h("div", { class: "bars" });
      s.a.forEach((v, i) => {
        const out = s.range && (i < s.range[0] || i > s.range[1]);
        const cls = (s.cls[i] || "") + (out ? " dim" : "");
        bars.append(h("div", { class: "bar-col" },
          h("div", { class: "bar-mark" }, (s.marks && s.marks[i]) || ""),
          h("div", { class: "bar-v" }, String(v)),
          h("div", { class: "bar " + cls, style: { height: Math.max(3, (v / max) * 220) + "px", marginLeft: s.split === i ? "10px" : "" } }),
          h("div", { class: "bar-i" }, String(i))));
      });
      stage.append(bars);
      if (s.aux) {
        const { L, R, i1, i2 } = s.aux;
        stage.append(h("div", { style: { display: "flex", gap: "30px", flexWrap: "wrap" } },
          labeled("left half", renderCells(L.map((v, k) => ({ v, cls: k < i1 ? "dim" : k === i1 ? "pointer" : "", top: k === i1 ? "i1" : "" })), { small: true, indices: false })),
          labeled("right half", renderCells(R.map((v, k) => ({ v, cls: k < i2 ? "dim" : k === i2 ? "pointer" : "", top: k === i2 ? "i2" : "" })), { small: true, indices: false }))));
      }
      stage.append(legend([["compare", "comparing"], ["active", "swapped / written"], ["pointer", "pivot / key / min"], ["done", "in final place"], ["muted", "outside current range (faded)"]]));
    }

    player.onReset = () => run();
    run();
    return player;
  },
};

/* ============================== Binary search ============================== */
VIZ.bsearch = {
  mount(host) {
    const ARRAY = [
      "binarySearch(ar, target):      // classic, on a sorted array",
      "  lo = 0, hi = n - 1",
      "  while lo <= hi:",
      "    mid = lo + (hi - lo) / 2",
      "    if ar[mid] == target: return mid",
      "    if ar[mid] < target:  lo = mid + 1",
      "    else:                 hi = mid - 1",
      "  return -1",
    ];
    const REAL = [
      "binarySearch(lo, hi, target, f): // BinarySearch.java",
      "  do:",
      "    mid = (hi + lo) / 2",
      "    value = f(mid)",
      "    if value > target: hi = mid",
      "    else:              lo = mid",
      "  while (hi - lo) > EPS",
      "  return mid",
    ];
    let mode = "array";
    const player = new Player(host, { render, pseudo: ARRAY, pseudoTitle: "Binary search" });
    const arrIn = numInput("2 5 8 12 16 23 38 56 72 91 95 99", "wide");
    const tIn = numInput("23");
    const sqIn = numInput("875", "narrow");
    const modeSeg = seg([["array", "Sorted array"], ["real", "Real numbers (repo: √x)"]], mode, (m) => { mode = m; sync(); run(); });
    const arrFields = h("span", { style: { display: "contents" } }, h("label", { class: "field" }, "sorted array", arrIn), h("label", { class: "field" }, "target", tIn));
    const realFields = h("span", { style: { display: "contents" } }, h("label", { class: "field" }, "find √ of", sqIn));
    player.toolbar.append(modeSeg, h("span", { class: "sep" }), arrFields, realFields, btn("Search ▶", () => run(true), "primary"),
      btn("Random", () => { const a = [...new Set(randomInts(16, 1, 99))].sort((x, y) => x - y); arrIn.value = a.join(" "); tIn.value = Math.random() < 0.8 ? a[Math.floor(Math.random() * a.length)] : 50; mode = "array"; modeSeg.set("array"); sync(); run(); }));
    onEnter(tIn, () => run(true));
    onEnter(sqIn, () => run(true));
    function sync() { arrFields.style.display = mode === "array" ? "contents" : "none"; realFields.style.display = mode === "real" ? "contents" : "none"; }

    function run(autoplay = false) {
      if (mode === "real") return runReal(autoplay);
      player.setPseudo(ARRAY, "Binary search");
      let a = parseNumbers(arrIn.value, { limit: 40 });
      const t = parseNumbers(tIn.value, { limit: 1 });
      if (!a || !a.length || !t || !t.length) { toast("Enter a sorted list and a target"); return; }
      const sorted = a.slice().sort((x, y) => x - y);
      const fixed = sorted.some((v, i) => v !== a[i]);
      a = sorted;
      const target = t[0];
      const frames = [];
      let lo = 0, hi = a.length - 1, steps = 0;
      const F = (msg, line, cls = {}, extra = {}) => frames.push({ state: { mode: "array", a, lo, hi, cls, ...extra }, msg, line, vars: { lo, hi, mid: extra.mid ?? "–", steps } });
      F(`${fixed ? "(Sorted your input first, because binary search <b>requires sorted data</b>.) " : ""}Search for <b>${target}</b>. Each step halves the search range, so at most ⌈log₂(${a.length + 1})⌉ = ${Math.ceil(Math.log2(a.length + 1))} steps.`, 1);
      while (lo <= hi) {
        const mid = lo + Math.floor((hi - lo) / 2);
        steps++;
        F(`Range [${lo}..${hi}] has ${hi - lo + 1} candidates. Check the middle: ar[${mid}] = ${a[mid]}.`, [2, 3], { [mid]: "compare" }, { mid });
        if (a[mid] === target) { F(`ar[${mid}] == ${target}: <b>found at index ${mid}</b> after ${steps} step(s). A linear scan could need ${a.length}.`, 4, { [mid]: "done" }, { mid }); player.load(frames, { autoplay }); return; }
        if (a[mid] < target) { F(`${a[mid]} &lt; ${target}: the target must be to the <b>right</b>. Discard the left half.`, 5, { [mid]: "active" }, { mid }); lo = mid + 1; }
        else { F(`${a[mid]} &gt; ${target}: the target must be to the <b>left</b>. Discard the right half.`, 6, { [mid]: "active" }, { mid }); hi = mid - 1; }
      }
      F(`lo (${lo}) &gt; hi (${hi}): the range is empty, so <b>${target} is not in the array</b>. Return -1.`, 7);
      player.load(frames, { autoplay });
    }

    function runReal(autoplay) {
      player.setPseudo(REAL, "BinarySearch.java");
      const t = parseNumbers(sqIn.value, { integers: false, min: 0, max: 1e6, limit: 1 });
      if (!t || !t.length) { toast("Enter a number between 0 and 1,000,000"); return; }
      const target = t[0];
      let lo = 0, hi = Math.max(1, target);
      const lo0 = lo, hi0 = hi;
      const frames = [];
      const rows = [];
      const EPS = 1e-8;
      let mid;
      frames.push({ state: { mode: "real", lo, hi, lo0, hi0, rows: [], target }, msg: `The reference repo's version searches over <b>real numbers</b>: find x in [${lo}, ${hi}] with f(x) = x² = ${target}. Since f is increasing, we can halve the interval each step.`, line: 0, vars: { lo, hi } });
      let iter = 0;
      do {
        mid = (hi + lo) / 2;
        const value = mid * mid;
        iter++;
        const up = value > target;
        rows.push({ iter, lo, hi, mid, value, up });
        if (up) hi = mid; else lo = mid;
        if (iter <= 14 || hi - lo <= EPS) {
          frames.push({ state: { mode: "real", lo, hi, lo0, hi0, mid, rows: rows.slice(), target }, msg: `mid = ${mid.toFixed(6)}, f(mid) = ${value.toFixed(4)} ${up ? "&gt;" : "≤"} ${target}, so ${up ? "hi" : "lo"} = mid. The interval is now ${(hi - lo).toExponential(2)} wide.`, line: up ? [2, 3, 4] : [2, 3, 5], vars: { iter, lo: lo.toFixed(6), hi: hi.toFixed(6) } });
        }
      } while (hi - lo > EPS);
      frames.push({ state: { mode: "real", lo, hi, lo0, hi0, mid, rows: rows.slice(), target, done: true }, msg: `Stopped after <b>${iter} iterations</b>, when hi − lo ≤ 1e-8. √${target} ≈ <b>${mid.toFixed(8)}</b> (Math.sqrt gives ${Math.sqrt(target).toFixed(8)}). That's O(log((hi−lo)/ε)).`, line: [6, 7], vars: { iter } });
      player.load(frames, { autoplay });
    }

    function render(f, stage) {
      const s = f.state;
      if (s.mode === "array") {
        const items = s.a.map((v, i) => {
          const out = i < s.lo || i > s.hi;
          const tags = [];
          if (i === s.lo) tags.push("lo");
          if (i === s.mid) tags.push("mid");
          if (i === s.hi) tags.push("hi");
          return { v, cls: s.cls[i] || (out ? "dim" : ""), top: tags.join(" ") };
        });
        stage.append(labeled("sorted array (faded = eliminated)", renderCells(items)));
        stage.append(legend([["compare", "mid (being checked)"], ["active", "ruled out"], ["done", "found"]]));
        return;
      }
      // number line
      const W = 640, H = 90, pad = 30;
      const X = (x) => pad + ((x - s.lo0) / (s.hi0 - s.lo0)) * (W - 2 * pad);
      const svg = S("svg", { class: "viz-svg", viewBox: `0 0 ${W} ${H}`, style: { maxWidth: W + "px" } });
      svg.append(S("line", { x1: pad, x2: W - pad, y1: 45, y2: 45, class: "edge" }));
      svg.append(S("rect", { x: X(s.lo), y: 33, width: Math.max(2, X(s.hi) - X(s.lo)), height: 24, rx: 4, style: { fill: "var(--st-pointer-soft)", stroke: "var(--st-pointer)", strokeWidth: 1.5 } }));
      svg.append(S("text", { class: "axis-t", x: pad, y: 80, "text-anchor": "middle" }, String(s.lo0)));
      svg.append(S("text", { class: "axis-t", x: W - pad, y: 80, "text-anchor": "middle" }, String(s.hi0)));
      if (s.mid !== undefined) {
        svg.append(S("line", { x1: X(s.mid), x2: X(s.mid), y1: 22, y2: 66, style: { stroke: "var(--st-active)", strokeWidth: 2 } }));
        svg.append(S("text", { class: "node-label", x: X(s.mid), y: 15, style: { fill: "var(--st-active)" } }, "mid " + s.mid.toFixed(3)));
      }
      stage.append(labeled(`search interval for √${s.target}`, svg));
      const t = h("table", { class: "mini-table" }, h("tr", null, ["iter", "lo", "hi", "mid", "mid²", "move"].map((x) => h("th", null, x))));
      s.rows.slice(-10).forEach((r) => t.append(h("tr", null, h("td", null, r.iter), h("td", null, r.lo.toFixed(6)), h("td", null, r.hi.toFixed(6)), h("td", null, r.mid.toFixed(6)), h("td", null, r.value.toFixed(3)), h("td", { class: r.up ? "compare" : "done" }, r.up ? "hi = mid" : "lo = mid"))));
      stage.append(labeled(`iterations (last ${Math.min(10, s.rows.length)} of ${s.rows.length})`, t));
    }

    player.onReset = () => run();
    sync();
    run();
    return player;
  },
};
