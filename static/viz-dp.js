/* Visualizer: dynamic programming tables. */
"use strict";

VIZ.dp = {
  mount(host, opts = {}) {
    const PSEUDO = {
      coin: [
        "coinChange(coins, n):          // CoinChange",
        "  dp[i][j] = min coins using the first i",
        "             coin types to make amount j",
        "  dp[0][0] = 0, dp[0][j>0] = null (impossible)",
        "  for i = 1..m, j = 0..n:",
        "    dp[i][j] = dp[i-1][j]          // skip coin i",
        "    if j - coin[i] >= 0 and dp[i][j-coin[i]] != null:",
        "      dp[i][j] = min(dp[i][j],",
        "                     dp[i][j-coin[i]] + 1)  // use it",
        "  return dp[m][n]",
        "  // backtrack to list the coins used",
      ],
      knap: [
        "knapsack(capacity, W, V):      // Knapsack_01",
        "  dp[i][sz] = best value using first i items",
        "              with capacity sz",
        "  for i = 1..n, sz = 1..capacity:",
        "    dp[i][sz] = dp[i-1][sz]            // skip",
        "    if sz >= w and dp[i-1][sz-w] + v > dp[i][sz]:",
        "      dp[i][sz] = dp[i-1][sz-w] + v    // take",
        "  return dp[n][capacity]",
        "  // backtrack: dp[i][sz] != dp[i-1][sz] ⇒ item i taken",
      ],
      lcs: [
        "lcs(A, B):                     // LongestCommonSubsequence",
        "  dp[i][j] = LCS length of A[0..i) and B[0..j)",
        "  for i = 1..n, j = 1..m:",
        "    if A[i-1] == B[j-1]:",
        "      dp[i][j] = dp[i-1][j-1] + 1",
        "    else:",
        "      dp[i][j] = max(dp[i-1][j], dp[i][j-1])",
        "  // backtrack from dp[n][m]:",
        "  //   match → go diagonal, else go to the larger",
      ],
      edit: [
        "editDistance(a, b):            // EditDistanceIterative",
        "  dp[i][j] = cost to turn a[0..i) into b[0..j)",
        "  dp[i][0] = i * delete; dp[0][j] = j * insert",
        "  for i = 1..n, j = 1..m:",
        "    substitute = dp[i-1][j-1]",
        "                 + (a[i-1] == b[j-1] ? 0 : sub)",
        "    delete = dp[i-1][j] + del",
        "    insert = dp[i][j-1] + ins",
        "    dp[i][j] = min(substitute, delete, insert)",
        "  return dp[n][m]",
      ],
    };
    const NAMES = { coin: "Coin change", knap: "0/1 Knapsack", lcs: "Longest common subsequence", edit: "Edit distance" };
    let prob = opts.problem || "coin";
    const player = new Player(host, { render, pseudo: PSEUDO[prob], pseudoTitle: NAMES[prob] });
    const fields = h("span", { style: { display: "contents" } });
    const probSeg = seg(Object.entries(NAMES).map(([k, v]) => [k, v.replace("Longest common subsequence", "LCS")]), prob, (p) => { prob = p; buildFields(); run(); });
    player.toolbar.append(probSeg, h("span", { class: "sep" }), fields, btn("Solve ▶", () => run(true), "primary"));
    const inputs = {
      coins: numInput("1 4 5", "mid"), amount: numInput("8"),
      weights: numInput("3 4 2 5", "mid"), values: numInput("4 5 3 6", "mid"), cap: numInput("8"),
      A: numInput("ABCBDAB", "mid"), B: numInput("BDCABA", "mid"),
      a: numInput("kitten", "mid"), b: numInput("sitting", "mid"),
    };
    Object.values(inputs).forEach((i) => onEnter(i, () => run(true)));
    function buildFields() {
      const F = (label, input) => h("label", { class: "field" }, label, input);
      const sets = {
        coin: [F("coins", inputs.coins), F("amount", inputs.amount)],
        knap: [F("weights", inputs.weights), F("values", inputs.values), F("capacity", inputs.cap)],
        lcs: [F("A", inputs.A), F("B", inputs.B)],
        edit: [F("from", inputs.a), F("to", inputs.b)],
      };
      fields.replaceChildren(...sets[prob]);
      probSeg.set(prob);
    }

    function run(autoplay = false) {
      player.setPseudo(PSEUDO[prob], NAMES[prob]);
      const frames = { coin, knap, lcs, edit }[prob]();
      if (frames) player.load(frames, { autoplay });
    }
    const grid = (r, c, fill) => Array.from({ length: r }, () => new Array(c).fill(fill));
    const snapshot = (dp) => dp.map((row) => row.slice());

    function coin() {
      const coins = parseNumbers(inputs.coins.value, { min: 1, max: 50, limit: 6 });
      const n = parseNumbers(inputs.amount.value, { min: 0, max: 30, limit: 1 })?.[0];
      if (!coins || !coins.length || n === undefined) { toast("Coins: up to 6 values 1–50; amount: 0–30"); return null; }
      const m = coins.length;
      const dp = grid(m + 1, n + 1, undefined);
      const frames = [];
      const rowH = ["∅", ...coins.map((c) => "≤ " + c)];
      const colH = Array.from({ length: n + 1 }, (_, j) => j);
      const F = (msg, line, cls = {}, extra = {}) => frames.push({ state: { dp: snapshot(dp), rowH, colH, rowTitle: "coins", colTitle: "amount", cls, ...extra }, msg, line, vars: extra.vars || {} });
      dp[0][0] = 0;
      for (let j = 1; j <= n; j++) dp[0][j] = null;
      F(`Row ∅ (no coins): amount 0 needs 0 coins; any other amount is <b>impossible</b> (∞).`, [1, 2, 3]);
      for (let i = 1; i <= m; i++) {
        const c = coins[i - 1];
        for (let j = 0; j <= n; j++) {
          dp[i][j] = dp[i - 1][j];
          const cls = { [`${i - 1},${j}`]: "compare" };
          let msg = `dp[${i}][${j}]: skipping coin ${c} gives ${fmt(dp[i - 1][j])}`;
          if (j - c >= 0 && dp[i][j - c] !== null) {
            cls[`${i},${j - c}`] = "compare";
            const w = dp[i][j - c] + 1;
            if (dp[i][j] === null || w < dp[i][j]) { dp[i][j] = w; msg += `; using one more coin ${c} gives dp[${i}][${j - c}] + 1 = ${w}, which is <b>better</b>.`; }
            else msg += `; using coin ${c} gives ${w}, no better.`;
          } else msg += j - c < 0 ? `; coin ${c} is too big for amount ${j}.` : `; amount ${j - c} is impossible with these coins.`;
          cls[`${i},${j}`] = "active";
          F(msg, j - c >= 0 ? [4, 5, 6, 7, 8] : [4, 5], cls, { vars: { i, j, coin: c } });
        }
      }
      const ans = dp[m][n];
      if (ans === null) { F(`dp[${m}][${n}] = ∞: amount ${n} <b>cannot be made</b> with these coins.`, 9, { [`${m},${n}`]: "active" }); return frames; }
      const used = [];
      let i = m, j = n;
      const path = { [`${i},${j}`]: "done" };
      while (j > 0) {
        const c = coins[i - 1];
        if (j - c >= 0 && dp[i][j - c] !== null && dp[i][j - c] < dp[i][j]) { used.push(c); j -= c; }
        else i--;
        path[`${i},${j}`] = "done";
        F(`Backtrack… coins so far: [${used.join(", ")}]`, 10, { ...path }, { vars: { i, j } });
      }
      F(`Answer: <b>${ans} coin(s)</b> make ${n}: ${used.join(" + ")}. Note that greedy (largest coin first) isn't always optimal; DP checks every option.`, 9, path);
      return frames;
    }

    function knap() {
      const W = parseNumbers(inputs.weights.value, { min: 1, max: 20, limit: 6 });
      const V = parseNumbers(inputs.values.value, { min: 0, max: 99, limit: 6 });
      const cap = parseNumbers(inputs.cap.value, { min: 1, max: 15, limit: 1 })?.[0];
      if (!W || !V || W.length !== V.length || !W.length || !cap) { toast("Same number of weights and values (≤ 6); capacity 1–15"); return null; }
      const n = W.length;
      const dp = grid(n + 1, cap + 1, 0);
      const frames = [];
      const rowH = ["∅", ...W.map((w, i) => `#${i + 1} w${w} v${V[i]}`)];
      const colH = Array.from({ length: cap + 1 }, (_, j) => j);
      const F = (msg, line, cls = {}, vars = {}) => frames.push({ state: { dp: snapshot(dp), rowH, colH, rowTitle: "items", colTitle: "capacity", cls }, msg, line, vars });
      F(`With no items (row ∅) or zero capacity (column 0) the best value is 0. Each cell asks: <b>skip</b> item i, or <b>take</b> it?`, [1, 2]);
      for (let i = 1; i <= n; i++) {
        const w = W[i - 1], v = V[i - 1];
        for (let sz = 1; sz <= cap; sz++) {
          dp[i][sz] = dp[i - 1][sz];
          const cls = { [`${i - 1},${sz}`]: "compare", [`${i},${sz}`]: "active" };
          let msg = `dp[${i}][${sz}]: skip item ${i} → ${dp[i - 1][sz]}`;
          let line = [3, 4];
          if (sz >= w) {
            cls[`${i - 1},${sz - w}`] = "compare";
            const take = dp[i - 1][sz - w] + v;
            if (take > dp[i][sz]) { dp[i][sz] = take; msg += `; take it → dp[${i - 1}][${sz - w}] + ${v} = ${take}, <b>better</b>.`; line = [5, 6]; }
            else { msg += `; take it → ${take}, not better.`; line = [4, 5]; }
          } else msg += `; item weight ${w} &gt; ${sz}, it doesn't fit.`;
          F(msg, line, cls, { i, sz, w, v });
        }
      }
      const taken = [];
      let sz = cap;
      const path = {};
      for (let i = n; i > 0; i--) {
        path[`${i},${sz}`] = "done";
        if (dp[i][sz] !== dp[i - 1][sz]) { taken.unshift(i); F(`dp[${i}][${sz}] ≠ dp[${i - 1}][${sz}], so item ${i} was <b>taken</b>.`, 8, { ...path, [`${i - 1},${sz}`]: "compare" }); sz -= W[i - 1]; }
        else F(`dp[${i}][${sz}] = dp[${i - 1}][${sz}], so item ${i} was skipped.`, 8, { ...path });
      }
      F(`Best value = <b>${dp[n][cap]}</b> using items ${taken.map((i) => "#" + i).join(", ") || "none"} (total weight ${taken.reduce((s, i) => s + W[i - 1], 0)} ≤ ${cap}). O(n · capacity) time.`, 7, path);
      return frames;
    }

    function lcs() {
      const A = inputs.A.value.trim().slice(0, 12), B = inputs.B.value.trim().slice(0, 12);
      if (!A || !B) { toast("Enter two strings (≤ 12 chars)"); return null; }
      const n = A.length, m = B.length;
      const dp = grid(n + 1, m + 1, 0);
      const frames = [];
      const rowH = ["∅", ...A], colH = ["∅", ...B];
      const F = (msg, line, cls = {}, extra = {}) => frames.push({ state: { dp: snapshot(dp), rowH, colH, rowTitle: "A", colTitle: "B", cls, hlRow: extra.r, hlCol: extra.c }, msg, line, vars: extra.vars || {} });
      F(`Compare "${esc(A)}" and "${esc(B)}". Row/column ∅ means an empty prefix, so the LCS is 0.`, 1);
      for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
        if (A[i - 1] === B[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1] + 1;
          F(`'${esc(A[i - 1])}' == '${esc(B[j - 1])}': <b>match!</b> Extend the diagonal: ${dp[i - 1][j - 1]} + 1 = ${dp[i][j]}.`, [3, 4], { [`${i - 1},${j - 1}`]: "compare", [`${i},${j}`]: "active" }, { r: i, c: j, vars: { i, j } });
        } else {
          dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
          F(`'${esc(A[i - 1])}' ≠ '${esc(B[j - 1])}': take the better of dropping a char from A (${dp[i - 1][j]}) or from B (${dp[i][j - 1]}) → ${dp[i][j]}.`, [5, 6], { [`${i - 1},${j}`]: "compare", [`${i},${j - 1}`]: "compare", [`${i},${j}`]: "active" }, { r: i, c: j, vars: { i, j } });
        }
      }
      let i = n, j = m, out = "";
      const path = { [`${i},${j}`]: "done" };
      while (i > 0 && j > 0) {
        if (A[i - 1] === B[j - 1]) { out = A[i - 1] + out; i--; j--; }
        else if (dp[i - 1][j] >= dp[i][j - 1]) i--;
        else j--;
        path[`${i},${j}`] = "done";
        F(`Backtrack… "${esc(out)}"`, [7, 8], { ...path });
      }
      F(`LCS length <b>${dp[n][m]}</b>: "<b>${esc(out)}</b>". O(n·m) time and space.`, 7, path);
      return frames;
    }

    function edit() {
      const a = inputs.a.value.trim().slice(0, 12), b = inputs.b.value.trim().slice(0, 12);
      if (!a && !b) { toast("Enter two strings (≤ 12 chars)"); return null; }
      const n = a.length, m = b.length;
      const dp = grid(n + 1, m + 1, undefined);
      const frames = [];
      const rowH = ["∅", ...a], colH = ["∅", ...b];
      const F = (msg, line, cls = {}, extra = {}) => frames.push({ state: { dp: snapshot(dp), rowH, colH, rowTitle: "from", colTitle: "to", cls, hlRow: extra.r, hlCol: extra.c }, msg, line, vars: extra.vars || {} });
      for (let i = 0; i <= n; i++) dp[i][0] = i;
      for (let j = 0; j <= m; j++) dp[0][j] = j;
      F(`Base cases: turning a prefix into "" takes i deletions; turning "" into a prefix takes j insertions (all costs = 1).`, 2);
      for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) {
        const same = a[i - 1] === b[j - 1];
        const sub = dp[i - 1][j - 1] + (same ? 0 : 1), del = dp[i - 1][j] + 1, ins = dp[i][j - 1] + 1;
        dp[i][j] = Math.min(sub, del, ins);
        const best = dp[i][j] === sub ? (same ? "match (free)" : "substitute") : dp[i][j] === del ? "delete" : "insert";
        F(`'${esc(a[i - 1])}'→'${esc(b[j - 1])}': ${same ? "match" : "substitute"} ${sub}, delete ${del}, insert ${ins}. Min = <b>${dp[i][j]}</b> (${best}).`, [4, 5, 6, 7, 8], { [`${i - 1},${j - 1}`]: "compare", [`${i - 1},${j}`]: "compare", [`${i},${j - 1}`]: "compare", [`${i},${j}`]: "active" }, { r: i, c: j, vars: { i, j } });
      }
      const ops = [];
      let i = n, j = m;
      const path = { [`${i},${j}`]: "done" };
      while (i > 0 || j > 0) {
        if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) { ops.unshift(a[i - 1] === b[j - 1] ? `keep ${a[i - 1]}` : `${a[i - 1]}→${b[j - 1]}`); i--; j--; }
        else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) { ops.unshift(`delete ${a[i - 1]}`); i--; }
        else { ops.unshift(`insert ${b[j - 1]}`); j--; }
        path[`${i},${j}`] = "done";
      }
      F(`Edit distance = <b>${dp[n][m]}</b>. One optimal script: ${ops.map(esc).join(", ")}.`, 9, path);
      return frames;
    }

    function fmt(v) { return v === null ? "∞" : v; }

    function render(f, stage) {
      const s = f.state;
      const t = h("table", { class: "dp" });
      t.append(h("tr", null, h("th", { class: "row-h" }, `${s.rowTitle} \\ ${s.colTitle}`), s.colH.map((c, j) => h("th", { class: j === s.hlCol ? "hl" : "" }, String(c)))));
      s.dp.forEach((row, i) => {
        t.append(h("tr", null, h("th", { class: "row-h" + (i === s.hlRow ? " hl" : "") }, String(s.rowH[i])),
          row.map((v, j) => {
            const cls = s.cls[`${i},${j}`] || "";
            if (v === undefined) return h("td", { class: "unset " + cls }, "·");
            if (v === null) return h("td", { class: "inf " + cls }, "∞");
            return h("td", { class: cls }, String(v));
          })));
      });
      stage.append(h("div", { class: "dp-wrap" }, t));
      stage.append(legend([["active", "cell being computed"], ["compare", "sub-problems it reads"], ["done", "backtrack path"]]));
    }

    player.onReset = () => run();
    buildFields();
    run();
    return player;
  },
};
