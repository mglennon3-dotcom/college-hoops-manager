"use strict";
/* Any table can be sorted by tapping a column: once for the best or the first, again the other way round, and a third time for the order it came in.
   UI.sorts is table -> {col, dir}. Tables show what they're given, so most are sorted as drawn. Long lists that only show their first rows sort the
   whole list with sortList, and mark their table "sorted" so it isn't done twice. */
const MONTH_AT = { Nov: 0, Dec: 1, Jan: 2, Feb: 3, Mar: 4, Apr: 5, May: 6, Jun: 7, Jul: 8, Aug: 9, Sep: 10, Oct: 11 }, FIRST_UP = /^(#|pick|rank|place|seed|pos|yr|year|date|decides|round|day|last visit|next visit)$/i;
/** What a cell is worth in a sort: a number, text, or null for nothing there, which always goes last. */
function cellValue(td) {
  if (!td) return null; const box = td.querySelector("input[type=checkbox]"); if (box) return +box.checked; const pick = td.querySelector("select"), stars = td.querySelector(".stars"); if (stars) return stars.textContent.length;
  const bar = td.querySelector(".energy + .num"), text = (pick ? pick.selectedOptions[0]?.textContent ?? "" : bar ? bar.textContent : td.textContent).replace(/\s+/g, " ").trim(); return textValue(text);
}
function textValue(text) {
  let m; if (!text || /^[–—-]$/.test(text)) return null;
  if (POSITION_NAMES.indexOf(text) > 0) return POSITION_NAMES.indexOf(text);
  if ((m = /^(RS )?(Fr|So|Jr|Sr)$/.exec(text))) return YEARS.indexOf(m[2]) + (m[1] ? 0.5 : 0);
  if ((m = /(?:Sun|Mon|Tue|Wed|Thu|Fri|Sat) ([A-Z][a-z]{2}) (\d+)/.exec(text))) return 40 * MONTH_AT[m[1]] + +m[2];
  if ((m = /^(\d+)′ ?(\d+)″$/.exec(text))) return 12 * m[1] + +m[2];
  if ((m = /^(\d+)-(\d+)(?:-\d+)?$/.exec(text))) return +m[1] + +m[2] ? 1000 * m[1] / (+m[1] + +m[2]) + m[1] / 100 : 0;
  if ((m = /^(\d+)–(\d+)$/.exec(text))) return (+m[1] + +m[2]) / 2;
  if ((m = /^(?:[WL] )?([+−-]?)\$?([\d,]*\.?\d+)\s?([KM]?)/.exec(text.replace(/^−\$/, "−")))) return (/[−-]/.test(m[1]) || /^−/.test(text) ? -1 : 1) * m[2].replace(/,/g, "") * ({ K: 1e3, M: 1e6 }[m[3]] ?? 1);
  // Chances read "Ahead 64%".
  if ((m = /(\d+)%$/.exec(text))) return +m[1]; return text.toLowerCase();
}
const compareValues = (a, b, dir) => (a === null || b === null ? (a === null) - (b === null) : typeof a === typeof b ? dir * (typeof a === "number" ? a - b : a.localeCompare(b)) : typeof a === "number" ? -1 : 1);
/** Sorts a whole list the way its table is sorted. `by` is heading -> value of an item. Lists nobody has sorted come back as they are. */
function sortList(key, list, by) { const s = UI.sorts[key], f = s && by[s.name]; return f ? list.map(x => [x, f(x)]).sort((a, b) => compareValues(a[1] ?? null, b[1] ?? null, s.dir)).map(x => x[0]) : list; }
function sortTables(root) {
  for (const t of root.querySelectorAll("table")) {
    const wrap = t.closest(".tbl-wrap"), heads = [...t.querySelectorAll("thead th")], body = t.tBodies[0], rows = body ? [...body.rows] : []; if (!wrap || !heads.length || rows.length < 3 || t.closest(".men,.board,.one") || t.querySelector(".split,[data-c=spot]")) continue;
    const names = heads.map(h => h.textContent.trim()), mark = /\bk-(\w+)/.exec(wrap.className)?.[1], key = mark ?? `${UI.page}|${names.join("|")}`, now = UI.sorts[key], whole = wrap.classList.contains("sorted");
    heads.forEach((h, i) => {
      if (!names[i]) return; const b = document.createElement("button"); b.className = "sort"; b.dataset.a = "sort"; b.dataset.v = JSON.stringify([key, i, names[i], FIRST_UP.test(names[i]) || rows.slice(0, 5).every(r => { const v = cellValue(r.cells[i]); return v === null || typeof v === "string"; }) ? 1 : -1]); b.append(...h.childNodes);
      if (now?.col === i) { b.insertAdjacentHTML("beforeend", `<span class="dir" aria-hidden="true">${now.dir > 0 ? "▲" : "▼"}</span>`); h.setAttribute("aria-sort", now.dir > 0 ? "ascending" : "descending"); } h.append(b);
    });
    if (!now || whole || names[now.col] !== now.name) continue;
    const list = rows.map(r => [r, cellValue(r.cells[now.col])]).sort((a, b) => compareValues(a[1], b[1], now.dir)); for (const [r] of list) { r.classList.remove("bench"); body.append(r); }
  }
}
function sortBy(v) { const [key, col, name, first] = JSON.parse(v), now = UI.sorts[key]; if (now?.col !== col) UI.sorts[key] = { col, name, dir: first }; else if (now.dir === first) now.dir = -first; else delete UI.sorts[key]; }
