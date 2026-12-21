/* Big-O explorer: growth chart, cost table, and a quick quiz. */
"use strict";

VIZ.bigo = {
  mount(host) {
    const SERIES = [
      { key: "1", label: "O(1)", f: () => 1, color: "var(--series-1)" },
      { key: "logn", label: "O(log n)", f: (n) => Math.max(Math.log2(n), 0), color: "var(--series-2)" },
      { key: "n", label: "O(n)", f: (n) => n, color: "var(--series-3)" },
      { key: "nlogn", label: "O(n log n)", f: (n) => n * Math.max(Math.log2(n), 0), color: "var(--series-4)" },
      { key: "n2", label: "O(n²)", f: (n) => n * n, color: "var(--series-5)" },
      { key: "2n", label: "O(2ⁿ)", f: (n) => Math.pow(2, n), color: "var(--series-6)" },
    ];
    const EXAMPLES = {
      "1": "array[i], stack push/pop, hash table get (avg)",
      logn: "binary search, balanced-BST lookup, heap insert",
      n: "linear scan, linked-list search, BFS/DFS (O(V+E))",
      nlogn: "merge sort, heapsort, quicksort (avg)",
      n2: "bubble / insertion / selection sort, nested loops",
      "2n": "all subsets, naive recursive Fibonacci",
    };
    let nMax = 20, logScale = false;

    const root = h("div", { class: "viz" });
    const nInput = h("input", { type: "range", min: 4, max: 64, value: nMax, style: { width: "200px", accentColor: "var(--accent)" } });
    const nLabel = h("b", { style: { fontFamily: "var(--mono)" } }, String(nMax));
    const scaleSeg = seg([["lin", "Linear y-axis"], ["log", "Log y-axis"]], "lin", (v) => { logScale = v === "log"; draw(); });
    nInput.addEventListener("input", () => { nMax = Number(nInput.value); nLabel.textContent = nMax; draw(); });
    root.append(h("div", { class: "viz-toolbar" }, h("label", { class: "field" }, "n up to", nInput, nLabel), scaleSeg,
      h("span", { class: "muted", style: { fontSize: "12.5px" } }, "Hover the chart to read every curve at a given n.")));
    const chartWrap = h("div", { class: "bigo-chart-wrap" });
    const tooltip = h("div", { class: "bigo-tooltip" });
    chartWrap.append(tooltip);
    const legendEl = h("div", { class: "legend", style: { marginBottom: "6px" } }, SERIES.map((s) => h("span", null, h("i", { class: "sw-line", style: { background: s.color, height: "3px", width: "14px" } }), s.label)));
    const tableBox = h("div");
    const quizBox = h("div", { class: "quiz" });
    root.append(h("div", { class: "stage", style: { minHeight: "auto" } },
      legendEl, chartWrap,
      labeled("How long would it take? (assuming 100 million simple steps per second)", tableBox),
      labeled("Quick check: what is the time complexity?", quizBox)));
    host.append(root);

    const W = 760, H = 330, L = 56, R = 104, T = 14, B = 36;
    function yMax() { return logScale ? Math.pow(2, nMax) : Math.max(nMax * nMax, nMax * Math.log2(nMax)) * 1.05; }
    function sy(v) {
      const top = yMax();
      if (logScale) return T + (H - T - B) * (1 - Math.log10(Math.max(v, 1)) / Math.log10(Math.max(top, 10)));
      return T + (H - T - B) * (1 - v / top);
    }
    const sx = (n) => L + ((n - 1) / (nMax - 1)) * (W - L - R);

    function draw() {
      const svg = S("svg", { class: "viz-svg", viewBox: `0 0 ${W} ${H}`, style: { maxWidth: W + "px" }, role: "img", "aria-label": "Growth of common complexity classes" });
      svg.append(S("defs", null, S("clipPath", { id: "plot-clip" }, S("rect", { x: L, y: T, width: W - L - R, height: H - T - B }))));
      // y grid
      const top = yMax();
      const ticks = [];
      if (logScale) { for (let p = 0; Math.pow(10, p) <= top; p++) ticks.push(Math.pow(10, p)); }
      else { const step = niceStep(top / 5); for (let v = 0; v <= top; v += step) ticks.push(v); }
      for (const v of ticks) {
        svg.append(S("line", { class: "grid-l", x1: L, x2: W - R, y1: sy(v), y2: sy(v) }));
        svg.append(S("text", { class: "axis-t", x: L - 8, y: sy(v) + 4, "text-anchor": "end" }, fmtNum(v)));
      }
      const xStep = nMax <= 20 ? 2 : nMax <= 40 ? 5 : 10;
      for (let n = 1; n <= nMax; n++) {
        if (n === 1 || n % xStep === 0) svg.append(S("text", { class: "axis-t", x: sx(n), y: H - B + 18, "text-anchor": "middle" }, String(n)));
      }
      svg.append(S("text", { class: "axis-t", x: (L + W - R) / 2, y: H - 2, "text-anchor": "middle" }, "input size n"));
      svg.append(S("text", { class: "axis-t", x: 12, y: T + 4, "text-anchor": "start" }, "steps"));
      // series
      const g = S("g", { "clip-path": "url(#plot-clip)" });
      const labels = [];
      for (const s of SERIES) {
        let d = "";
        for (let k = 0; k <= 200; k++) {
          const n = 1 + ((nMax - 1) * k) / 200;
          d += (k ? " L " : "M ") + sx(n).toFixed(1) + " " + Math.max(sy(s.f(n)), T - 50).toFixed(1);
        }
        g.append(S("path", { class: "series-l", d, style: { stroke: s.color } }));
        // end label: at right edge if visible, otherwise where it exits the top
        const endV = s.f(nMax);
        let lx = W - R + 6, ly = sy(endV);
        if (endV > top) {
          let n = nMax; while (n > 1 && s.f(n) > top) n -= 0.05;
          lx = sx(n) + 6; ly = T + 8;
        }
        labels.push({ s, lx, ly });
      }
      svg.append(g);
      // de-collide end labels
      labels.sort((a, b) => a.ly - b.ly);
      for (let i = 1; i < labels.length; i++) {
        if (Math.abs(labels[i].lx - labels[i - 1].lx) < 60 && labels[i].ly - labels[i - 1].ly < 14) labels[i].ly = labels[i - 1].ly + 14;
      }
      for (const { s, lx, ly } of labels) svg.append(S("text", { class: "series-lbl", x: lx, y: ly + 4 }, s.label));
      // crosshair
      const cross = S("line", { x1: 0, x2: 0, y1: T, y2: H - B, style: { stroke: "var(--text-3)", strokeWidth: 1, strokeDasharray: "3 3", display: "none" } });
      const dots = SERIES.map((s) => S("circle", { r: 4.5, style: { fill: s.color, stroke: "var(--surface)", strokeWidth: 2, display: "none" } }));
      svg.append(cross, ...dots);
      const hit = S("rect", { x: L, y: T, width: W - L - R, height: H - T - B, style: { fill: "transparent", cursor: "crosshair" } });
      svg.append(hit);
      hit.addEventListener("mousemove", (event) => {
        const box = svg.getBoundingClientRect();
        const scale = W / box.width;
        const x = (event.clientX - box.left) * scale;
        const n = Math.min(nMax, Math.max(1, Math.round(1 + ((x - L) / (W - L - R)) * (nMax - 1))));
        cross.setAttribute("x1", sx(n)); cross.setAttribute("x2", sx(n)); cross.style.display = "";
        SERIES.forEach((s, i) => {
          const v = s.f(n);
          const visible = v <= top;
          dots[i].style.display = visible ? "" : "none";
          dots[i].setAttribute("cx", sx(n)); dots[i].setAttribute("cy", sy(v));
        });
        tooltip.replaceChildren(h("div", { style: { fontWeight: 700, marginBottom: "4px" } }, `n = ${n}`),
          ...SERIES.slice().reverse().map((s) => h("div", { class: "tt-row" }, h("span", { class: "sw-line", style: { background: s.color } }), s.label, h("b", null, fmtNum(s.f(n))))));
        tooltip.style.display = "block";
        const px = sx(n) / scale;
        tooltip.style.left = (px > box.width * 0.6 ? px - 190 : px + 14) + "px";
        tooltip.style.top = "20px";
      });
      hit.addEventListener("mouseleave", () => { tooltip.style.display = "none"; cross.style.display = "none"; dots.forEach((d) => (d.style.display = "none")); });
      chartWrap.replaceChildren(svg, tooltip);
    }

    function niceStep(raw) {
      const p = Math.pow(10, Math.floor(Math.log10(raw)));
      const m = raw / p;
      return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p;
    }
    function fmtNum(v) {
      if (v >= 1e15) return v.toExponential(1);
      if (v >= 1e9) return (v / 1e9).toFixed(v >= 1e10 ? 0 : 1) + "B";
      if (v >= 1e6) return (v / 1e6).toFixed(v >= 1e7 ? 0 : 1) + "M";
      if (v >= 1e4) return (v / 1e3).toFixed(0) + "k";
      return Number.isInteger(v) ? String(v) : v.toFixed(1);
    }
    function fmtTime(steps) {
      const s = steps / 1e8;
      if (!Number.isFinite(s) || s > 3.15e7 * 1e6) return "longer than the universe";
      if (s < 1e-6) return "< 1 µs";
      if (s < 1e-3) return (s * 1e6).toFixed(0) + " µs";
      if (s < 1) return (s * 1e3).toFixed(0) + " ms";
      if (s < 60) return s.toFixed(1) + " s";
      if (s < 3600) return (s / 60).toFixed(0) + " min";
      if (s < 86400) return (s / 3600).toFixed(1) + " h";
      if (s < 3.15e7) return (s / 86400).toFixed(0) + " days";
      return (s / 3.15e7).toExponential(1) + " years";
    }
    function table() {
      const ns = [10, 1000, 1e6, 1e9];
      const t = h("table", { class: "bigo-table" },
        h("tr", null, h("th", null, "complexity"), ns.map((n) => h("th", null, "n = " + fmtNum(n))), h("th", null, "typical examples")));
      for (const s of SERIES) {
        t.append(h("tr", null, h("td", { class: "o" }, h("span", { class: "sw-line", style: { background: s.color, marginRight: "6px", verticalAlign: "middle" } }), s.label),
          ns.map((n) => h("td", { class: "tnote" }, s.key === "2n" && n > 100 ? "never finishes" : fmtTime(s.f(n)))),
          h("td", { class: "tnote" }, EXAMPLES[s.key])));
      }
      tableBox.replaceChildren(t);
    }

    const QUIZ = [
      { code: "int sum = 0;\nfor (int i = 0; i < n; i++)\n  sum += arr[i];", answer: "O(n)", why: "One loop that runs n times, doing constant work each time." },
      { code: "for (int i = 0; i < n; i++)\n  for (int j = 0; j < n; j++)\n    count++;", answer: "O(n²)", why: "n iterations of an inner loop that runs n times: n × n." },
      { code: "int i = n;\nwhile (i > 1)\n  i = i / 2;", answer: "O(log n)", why: "The value halves every step, and you can only halve n about log₂ n times." },
      { code: "return arr[arr.length - 1];", answer: "O(1)", why: "Array indexing is a direct address computation, independent of n." },
      { code: "for (int i = 0; i < n; i++)\n  for (int j = 1; j < n; j *= 2)\n    work();", answer: "O(n log n)", why: "The outer loop runs n times and the inner loop doubles j, so it runs log n times." },
      { code: "int fib(int n) {\n  if (n < 2) return n;\n  return fib(n-1) + fib(n-2);\n}", answer: "O(2ⁿ)", why: "Each call branches into two more calls; the tree has about 2ⁿ nodes. (With DP it drops to O(n)!)" },
      { code: "for (int i = 0; i < n; i++) a++;\nfor (int j = 0; j < m; j++) b++;", answer: "O(n + m)", why: "Two separate loops add up rather than multiply. Keep both variables if they are independent inputs." },
    ];
    let q = 0, score = 0, answered = 0;
    function quiz() {
      const item = QUIZ[q];
      const opts = ["O(1)", "O(log n)", "O(n)", "O(n + m)", "O(n log n)", "O(n²)", "O(2ⁿ)"];
      const why = h("div", { class: "quiz-why" });
      const nextBtn = h("button", { class: "btn sm", style: { display: "none" }, onclick: () => { q = (q + 1) % QUIZ.length; quiz(); } }, "Next question →");
      let done = false;
      const buttons = opts.map((o) => h("button", { class: "btn sm", onclick: (e) => {
        if (done) return;
        done = true; answered++;
        const right = o === item.answer;
        if (right) score++;
        e.currentTarget.classList.add(right ? "right" : "wrong");
        buttons.forEach((b) => { if (b.textContent === item.answer) b.classList.add("right"); });
        why.innerHTML = `${right ? "✓ Correct." : "✗ Not quite: it's <b>" + item.answer + "</b>."} ${esc(item.why)} <span class="muted">(score ${score}/${answered})</span>`;
        nextBtn.style.display = "";
      } }, o));
      quizBox.replaceChildren(h("div", { class: "muted", style: { fontSize: "12px" } }, `Question ${q + 1} of ${QUIZ.length}`), h("pre", null, item.code), h("div", { class: "quiz-opts" }, buttons), why, h("div", null, nextBtn));
    }

    draw(); table(); quiz();
    return { destroy() {} };
  },
};
