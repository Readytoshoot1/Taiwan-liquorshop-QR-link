// 위스키 정보 탭: whiskey_information/*.json 을 읽어 배치별 정보를 보여준다.
(function () {
  const root = document.getElementById("whiskey");
  if (!root) return;

  const seriesTabsEl = document.getElementById("wkSeriesTabs");
  const headEl = document.getElementById("wkHead");
  const sortEl = document.getElementById("wkSort");
  const viewEl = document.getElementById("wkView");
  const listEl = document.getElementById("wkList");
  const emptyEl = document.getElementById("wkEmpty");

  const state = { series: [], active: 0, sort: "release", view: "card" };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function ratingValue(r) {
    const e = r.whiskybase_rating_estimate;
    if (!e) return null;
    if (typeof e.min === "number" && typeof e.max === "number") return (e.min + e.max) / 2;
    if (typeof e.max === "number") return e.max;
    if (typeof e.min === "number") return e.min;
    return null;
  }

  const sorters = {
    release: (a, b) => (a.release_number ?? 0) - (b.release_number ?? 0),
    latest: (a, b) => (b.release_number ?? 0) - (a.release_number ?? 0),
    rating: (a, b) => {
      const x = ratingValue(a);
      const y = ratingValue(b);
      if (x === null && y === null) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      return y - x;
    },
    rank: (a, b) => (a.rank_10yr ?? 999) - (b.rank_10yr ?? 999),
  };

  function caskClass(type) {
    const t = String(type || "").toLowerCase();
    if (t.includes("bourbon") || t.includes("버번")) return "wk-cask-bourbon";
    if (t.includes("sherry") || t.includes("셰리")) return "wk-cask-sherry";
    if (t.includes("port") || t.includes("포트")) return "wk-cask-port";
    if (t.includes("rum") || t.includes("럼")) return "wk-cask-rum";
    return "wk-cask-other";
  }

  function caskBar(casks) {
    const wrap = el("div", "wk-cask");
    const bar = el("div", "wk-cask-bar");
    const legend = el("div", "wk-cask-legend");
    casks.forEach((c) => {
      const pct = Number(c.percentage) || 0;
      const seg = el("span", "wk-cask-seg " + caskClass(c.type));
      seg.style.width = pct + "%";
      seg.title = `${c.type} ${pct}%`;
      bar.appendChild(seg);
      const item = el("span", "wk-cask-item");
      item.appendChild(el("i", "wk-cask-dot " + caskClass(c.type)));
      item.appendChild(document.createTextNode(`${c.type} ${pct}%`));
      legend.appendChild(item);
    });
    wrap.append(bar, legend);
    return wrap;
  }

  function chip(label, value, className) {
    const c = el("span", "wk-chip" + (className ? " " + className : ""));
    c.appendChild(el("span", "wk-chip-label", label));
    c.appendChild(el("strong", null, value));
    return c;
  }

  function rankBadge(label, rank) {
    const cls = rank === 1 ? "wk-rank wk-rank-top" : "wk-rank";
    return el("span", cls, `${label} ${rank}위`);
  }

  function fmtBottles(n) {
    return typeof n === "number" ? n.toLocaleString("ko-KR") + "병" : null;
  }

  function releaseTitle(r) {
    return r.release_period ? `${r.release_number}차 · ${r.release_period}` : `${r.release_number}차`;
  }

  function buildCard(r) {
    const card = el("article", "wk-card");

    const top = el("div", "wk-card-top");
    top.appendChild(el("h3", "wk-card-title", releaseTitle(r)));
    const ranks = el("div", "wk-ranks");
    if (r.rank_10yr) ranks.appendChild(rankBadge("10년급 랭킹", r.rank_10yr));
    if (r.rank_5yr) ranks.appendChild(rankBadge("5년 이내 랭킹", r.rank_5yr));
    top.appendChild(ranks);
    card.appendChild(top);

    const chips = el("div", "wk-chips");
    if (r.age_years) chips.appendChild(chip("숙성", `${r.age_years}년`));
    if (r.abv) chips.appendChild(chip("도수", `${r.abv}%`));
    const bottles = fmtBottles(r.bottle_count);
    if (bottles) chips.appendChild(chip("생산량", bottles));
    if (r.bottling_year) chips.appendChild(chip("병입", `${r.bottling_year}`));
    card.appendChild(chips);

    if (r.barley && (r.barley.variety || r.barley.farm)) {
      const b = el("p", "wk-line");
      b.appendChild(el("span", "wk-line-label", "보리"));
      b.appendChild(document.createTextNode([r.barley.variety, r.barley.farm].filter(Boolean).join(" · ")));
      card.appendChild(b);
    }

    if (Array.isArray(r.casks) && r.casks.length) {
      const c = el("div", "wk-line");
      c.appendChild(el("span", "wk-line-label", "캐스크"));
      c.appendChild(caskBar(r.casks));
      card.appendChild(c);
    } else if (r.cask_summary_ko) {
      const c = el("p", "wk-line");
      c.appendChild(el("span", "wk-line-label", "캐스크"));
      c.appendChild(document.createTextNode(r.cask_summary_ko));
      card.appendChild(c);
    }

    const rate = r.whiskybase_rating_estimate;
    if (rate && rate.display) {
      const p = el("p", "wk-line");
      p.appendChild(el("span", "wk-line-label", "WB 평점"));
      p.appendChild(el("strong", "wk-rating", rate.display));
      if (rate.is_live_verified === false) p.appendChild(el("span", "wk-tag", "추정"));
      card.appendChild(p);
    }

    if (r.review_summary_ko) card.appendChild(el("p", "wk-review", r.review_summary_ko));
    if (r.note_ko) card.appendChild(el("p", "wk-note", r.note_ko));

    if (Array.isArray(r.needs_verification) && r.needs_verification.length) {
      const d = el("details", "wk-verify");
      d.appendChild(el("summary", null, "확인 필요 항목"));
      const ul = el("ul");
      r.needs_verification.forEach((t) => ul.appendChild(el("li", null, t)));
      d.appendChild(ul);
      card.appendChild(d);
    }
    return card;
  }

  function buildTable(releases) {
    const wrap = el("div", "wk-table-wrap");
    const table = el("table", "wk-table");
    const head = el("tr");
    ["차수", "병입", "숙성", "도수", "생산량", "보리", "캐스크", "WB 평점", "10년급"].forEach((h) =>
      head.appendChild(el("th", null, h))
    );
    table.appendChild(el("thead")).appendChild(head);
    const body = el("tbody");
    releases.forEach((r) => {
      const tr = el("tr");
      const cells = [
        `${r.release_number}차`,
        r.release_period || r.bottling_year || "-",
        r.age_years ? `${r.age_years}년` : "-",
        r.abv ? `${r.abv}%` : "-",
        fmtBottles(r.bottle_count) || "-",
        r.barley ? [r.barley.variety, r.barley.farm].filter(Boolean).join(" · ") : "-",
        r.cask_summary_ko || "-",
        r.whiskybase_rating_estimate?.display || "-",
        r.rank_10yr ? `${r.rank_10yr}위` : "-",
      ];
      cells.forEach((t) => tr.appendChild(el("td", null, String(t))));
      body.appendChild(tr);
    });
    table.appendChild(body);
    wrap.appendChild(table);
    return wrap;
  }

  function renderSeriesTabs() {
    seriesTabsEl.innerHTML = "";
    seriesTabsEl.hidden = state.series.length <= 1;
    state.series.forEach((s, i) => {
      const btn = el("button", "tab-btn" + (i === state.active ? " active" : ""), s.series_ko || s.series);
      btn.type = "button";
      btn.addEventListener("click", () => {
        state.active = i;
        render();
      });
      seriesTabsEl.appendChild(btn);
    });
  }

  function renderHead(s) {
    headEl.innerHTML = "";
    const title = el("h2", "wk-title", s.series_ko || s.series);
    headEl.appendChild(title);
    if (s.series_ko && s.series) headEl.appendChild(el("p", "wk-subtitle", s.series));

    const meta = el("div", "wk-chips");
    if (s.distillery) meta.appendChild(chip("증류소", s.distillery));
    if (s.region) meta.appendChild(chip("지역", s.region));
    meta.appendChild(chip("배치", `${s.releases.length}개`));
    if (s.last_updated) meta.appendChild(chip("업데이트", s.last_updated));
    headEl.appendChild(meta);

    const history = Array.isArray(s.history_ko) ? s.history_ko : s.history_ko ? [s.history_ko] : [];
    if (history.length) {
      const d = el("details", "wk-history");
      d.open = true;
      d.appendChild(el("summary", null, "시리즈 히스토리"));
      history.forEach((t) => d.appendChild(el("p", null, t)));
      headEl.appendChild(d);
    }
    if (s.data_disclaimer) {
      const d = el("details", "wk-disclaimer");
      d.appendChild(el("summary", null, "데이터 안내"));
      d.appendChild(el("p", null, s.data_disclaimer));
      headEl.appendChild(d);
    }
  }

  function render() {
    const s = state.series[state.active];
    renderSeriesTabs();
    if (!s) {
      headEl.innerHTML = "";
      listEl.innerHTML = "";
      emptyEl.hidden = false;
      return;
    }
    emptyEl.hidden = true;
    renderHead(s);
    const releases = [...s.releases].sort(sorters[state.sort]);
    listEl.innerHTML = "";
    listEl.className = state.view === "table" ? "wk-list wk-list-table" : "wk-list";
    if (state.view === "table") listEl.appendChild(buildTable(releases));
    else releases.forEach((r) => listEl.appendChild(buildCard(r)));
  }

  sortEl.addEventListener("change", () => {
    state.sort = sortEl.value;
    render();
  });
  viewEl.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.view = btn.dataset.view;
      viewEl.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      render();
    });
  });

  async function load() {
    try {
      const index = await (await fetch("whiskey_information/index.json")).json();
      const loaded = await Promise.all(
        index.files.map(async (name) => {
          try {
            const res = await fetch("whiskey_information/" + encodeURIComponent(name));
            return res.ok ? await res.json() : null;
          } catch (e) {
            return null;
          }
        })
      );
      state.series = loaded.filter((d) => d && Array.isArray(d.releases));
    } catch (e) {
      state.series = [];
    }
    render();
  }

  load();
})();
