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

  const searchEl = document.getElementById("wkSearch");
  const emptyText = emptyEl.textContent;

  const state = { series: [], active: 0, sort: "release", view: "table", query: "" };

  const CASK_NAMES = { bourbon: "Bourbon", sherry: "Sherry", port: "Port", rum: "Rum", burgundy: "Burgundy" };

  // 파일마다 구조가 달라도 같은 화면으로 그리도록 공통 형태로 바꾼다.
  // 지원: (1) series + releases[]  (2) metadata + eras[] + batches[]
  const CATEGORY_LABELS = { ten_aged_years: "10년 숙성 에디션", special_edition: "스페셜 에디션" };

  // (3) meta + releases[] (옥토모어 형태)
  function normalizeMeta(d) {
    const m = d.meta;
    const conv = m.naming_convention || {};
    const releases = d.releases;
    const subKey = (r) => (r.sub_series ? parseInt(String(r.sub_series).slice(1), 10) || 0 : 0);

    const eraIds = [...new Set(releases.map((r) => r.era).filter(Boolean))].sort((a, b) => {
      if (a === "special") return 1;
      if (b === "special") return -1;
      return parseInt(a, 10) - parseInt(b, 10);
    });
    const eras = eraIds.map((id) => {
      const years = releases.filter((r) => r.era === id).map((r) => r.release_year).filter(Boolean);
      const range = years.length ? ` (${Math.min(...years)}~${Math.max(...years)})` : "";
      const name = id === "special" ? "10년 숙성·스페셜 에디션" : `${id.replace("-", "~")} 시리즈`;
      return { id, name: name + range };
    });

    const sections = [];
    const convRows = Object.entries(conv).map(([k, v]) => [`${k} ${v.title || ""}`.trim(), v.description_ko || ""]);
    if (convRows.length) sections.push({ title: "명명 규칙 (.1~.4)", rows: convRows });
    const insightRows = (m.key_insights || []).map((x) => [x.topic_ko, x.detail_ko]);
    if (insightRows.length) sections.push({ title: "핵심 인사이트", rows: insightRows });

    const disclaimers = (m.verification_notes || []).map((x) =>
      x.batch === "whiskybase_policy" ? `WB 평점 기준: ${x.note_ko}` : `${x.batch}: ${x.note_ko}`
    );

    return {
      title: m.title_ko || m.title,
      tabLabel: m.tab_label || m.title_ko || m.title,
      subtitle: m.title_ko ? m.title : "",
      chips: [
        ["증류소", m.distillery],
        ["지역", m.region],
        ["배치", `${releases.length}개`],
        ["업데이트", m.last_updated],
      ],
      history: [],
      sections,
      disclaimers,
      eras,
      items: releases.map((r) => {
        const wb = r.whiskybase || {};
        let rating = null;
        if (typeof wb.score === "number") {
          const tag = [wb.reference || "스냅샷", wb.votes && !String(wb.reference || "").includes("표") ? `${wb.votes}표` : null].filter(Boolean).join(" · ");
          rating = { display: `${wb.score}점`, min: wb.score, max: wb.score, tag };
        } else if (wb.score_approx) {
          rating = { display: String(wb.score_approx), tag: "근사" };
        }
        const pills = [];
        if (CATEGORY_LABELS[r.category]) pills.push(CATEGORY_LABELS[r.category]);
        if (r.sub_series && conv[r.sub_series]) pills.push(`${r.sub_series} ${conv[r.sub_series].title}`);
        return {
          number: r.batch,
          order: (r.release_year || 0) * 1000 + (r.series || 0) * 10 + subKey(r),
          title: `${r.name_ko || r.name} · ${r.release_year}`,
          period: r.release_year,
          bottlingYear: r.release_year,
          age: r.age_years,
          abv: r.abv,
          ppm: r.ppm,
          ppmNote: r.ppm_note,
          barley: r.barley_origin ? { variety: r.barley_origin } : null,
          caskSummary: r.cask_summary_ko,
          rating,
          summary: r.highlights_ko,
          highlights: pills,
          verify: r.verification_note ? [r.verification_note] : [],
          era: r.era,
        };
      }),
    };
  }

  // (4) meta + identification_flow[] + generations[] (맥캘란 그랑리제르바처럼 판 구분 가이드)
  function normalizeGuide(d) {
    const m = d.meta || {};
    const src = m.source_video || {};
    const specs = m.specs_from_label || {};
    const priceUnit = m.price_currency || "";
    const groups = d.generations.map((g) => ({
      name: g.korean_generation,
      evaluation: g.evaluation || null,
      editions: (g.taiwan_editions || []).map((e) => {
        const id = e.identification || {};
        const details = [
          ["제품명 줄 수", id.back_label_product_name_lines ? `${id.back_label_product_name_lines}줄` : null],
          ["병목 로고", id.neck_logo_position],
          ["'12' 앞 한자", id.chinese_chars_before_12],
          ["리사이클링 표시", id.recycling_mark_position_rule],
          ["집 모양 그림", id.top_house_illustration_rule],
          ["뒷면 문구", id.back_label_product_name_text],
        ].filter((x) => x[1]);
        const above = /이상/.test(e.price_note || "");
        return {
          group: g.korean_generation,
          name: e.edition_name,
          standard: e.is_standard_korean_mapping,
          mappingNote: e.mapping_note,
          price: e.estimated_taiwan_price_twd,
          priceText: e.estimated_taiwan_price_twd
            ? `${priceUnit} ${e.estimated_taiwan_price_twd.toLocaleString("ko-KR")} ${above ? "이상(추정)" : "이하"}`
            : null,
          priceNote: e.price_note,
          rule: id.summary_rule,
          details,
          characteristics: e.characteristics || [],
          evaluation: g.evaluation || null,
        };
      }),
    }));
    const history = [m.classification_overview, m.price_reference_note].filter(Boolean);
    return {
      kind: "guide",
      title: m.product_name,
      tabLabel: m.tab_label || String(m.product_name || "").replace(/\s*\(.*\)\s*$/, ""),
      subtitle: "",
      chips: [
        ["도수", specs.abv],
        ["용량", specs.volume],
        ["시세 기준", priceUnit],
        ["영상 게시", src.publish_date],
      ],
      source: src.url ? { title: src.title, channel: src.channel, url: src.url, date: src.publish_date } : null,
      history,
      disclaimers: [],
      sections: [],
      eras: [],
      items: [],
      flow: d.identification_flow || [],
      groups,
    };
  }

  // (5) series_info + releases[] (스프링뱅크 셰리 우드처럼 캐스크별 숙성 연수가 있는 시리즈)
  function normalizeSeriesInfo(d) {
    const m = d.series_info;
    const spec = m.common_specs || {};
    const flags = [spec.natural_color ? "착색 없음" : null, spec.non_chill_filtered ? "비냉각여과" : null].filter(Boolean);
    return {
      title: m.name_ko || m.name_en,
      tabLabel: m.tab_label || m.name_ko || m.name_en,
      subtitle: m.name_ko ? m.name_en : "",
      chips: [
        ["증류소", m.distillery],
        ["지역", m.region],
        ["숙성", spec.age ? `${spec.age}년` : null],
        ["기간", m.release_span],
        ["배치", `${d.releases.length}개`],
        ["용량", spec.volume_ml ? `${spec.volume_ml}ml` : null],
        ["특징", flags.join(" · ") || null],
      ],
      history: m.concept ? [m.concept] : [],
      images: Array.isArray(m.images) ? m.images : [],
      disclaimers: [],
      eras: [],
      items: d.releases.map((r) => {
        const mat = r.maturation || {};
        const wb = r.whiskybase || {};
        const total = (mat.bourbon_years || 0) + (mat.sherry_years || 0);
        const casks = total
          ? [["Bourbon", mat.bourbon_years, "버번"], ["Sherry", mat.sherry_years, r.cask_type || "셰리"]]
              .filter((c) => c[1])
              .map(([type, years, name]) => ({ type, percentage: (years / total) * 100, label: `${name} ${years}년` }))
          : null;
        return {
          number: `${r.order}. ${r.cask_type}`,
          order: r.order,
          title: `${r.order}. ${r.name_ko || r.name_en}`,
          nameEn: r.name_en,
          period: r.bottling_date || r.release_year,
          bottlingYear: r.release_year,
          bottlingMonth: r.bottling_date,
          age: spec.age,
          abv: r.abv || spec.abv,
          bottles: r.bottles_worldwide,
          casks,
          caskSummary: mat.summary || r.cask_type,
          rating: typeof wb.rating === "number"
            ? { display: `${wb.rating}점`, min: wb.rating, max: wb.rating, tag: wb.note || (wb.votes ? `${wb.votes}표` : "") }
            : null,
          summary: r.tasting_notes?.summary,
          keywords: r.tasting_notes?.keywords || [],
          highlights: r.flavor_profile ? [r.flavor_profile] : [],
        };
      }),
    };
  }

  // (6) metadata + events[] (연도별 행사 일정)
  function normalizeEvents(d) {
    const m = d.metadata || {};
    const count = (status) => d.events.filter((e) => e.status === status).length;
    return {
      kind: "events",
      title: m.title,
      tabLabel: m.tab_label || m.title,
      subtitle: "",
      chips: [
        ["행사", `${d.events.length}개`],
        ["일정 확정", `${count("confirmed")}개`],
        ["일정 미정", `${count("tentative")}개`],
        ["업데이트", m.lastUpdated],
      ],
      history: [],
      disclaimers: [],
      sections: (d.tips || []).length
        ? [{ title: "방문 팁", open: true, rows: d.tips.map((t) => [t.title, t.content]) }]
        : [],
      eras: [],
      items: d.events.map((e) => ({
        name: e.nameKo,
        nameLocal: e.nameLocal,
        date: e.dateDisplay,
        endDate: e.endDate,
        month: e.startDate ? `${Number(e.startDate.slice(5, 7))}월` : null,
        statusText: e.status === "confirmed" ? "확정" : "일정 미정",
        confirmed: e.status === "confirmed",
        category: e.category,
        focused: e.isWhiskyFocused,
        city: e.city,
        venue: e.venue,
        summary: e.description,
        url: /^https?:/.test(e.officialUrl || "") ? e.officialUrl : null,
        note: e.note,
      })),
    };
  }

  function normalize(d) {
    if (Array.isArray(d.events)) return normalizeEvents(d);
    if (d.series_info && Array.isArray(d.releases)) return normalizeSeriesInfo(d);
    if (Array.isArray(d.generations) && Array.isArray(d.identification_flow)) return normalizeGuide(d);
    if (d.meta && Array.isArray(d.releases)) return normalizeMeta(d);
    if (Array.isArray(d.releases)) {
      return {
        title: d.series_ko || d.series,
        tabLabel: d.tab_label || d.series_ko || d.series,
        subtitle: d.series_ko ? d.series : "",
        chips: [
          ["증류소", d.distillery],
          ["지역", d.region],
          ["배치", `${d.releases.length}개`],
          ["업데이트", d.last_updated],
        ],
        history: Array.isArray(d.history_ko) ? d.history_ko : d.history_ko ? [d.history_ko] : [],
        disclaimers: d.data_disclaimer ? [d.data_disclaimer] : [],
        eras: Array.isArray(d.eras) ? d.eras : [],
        items: d.releases.map((r) => ({
          number: r.release_number,
          title: r.release_period ? `${r.release_number}차 · ${r.release_period}` : `${r.release_number}차`,
          period: r.release_period || r.bottling_year,
          bottlingYear: r.bottling_year,
          age: r.age_years,
          abv: r.abv,
          bottles: r.bottle_count,
          barley: r.barley,
          casks: r.casks,
          caskSummary: r.cask_summary_ko,
          caskEstimated: false,
          rating: r.whiskybase_rating_estimate,
          rank10: r.rank_10yr,
          rank5: r.rank_5yr,
          summary: r.review_summary_ko,
          note: r.note_ko,
          highlights: r.highlights || [],
          tasting: r.tasting_notes,
          verify: r.needs_verification,
          era: r.era_id,
        })),
      };
    }
    const m = d.metadata || {};
    const flags = [];
    if (m.natural_colour) flags.push("착색 없음");
    if (m.non_chill_filtered) flags.push("비냉각여과");
    const notes = Array.isArray(m.notes) ? m.notes : m.notes ? [m.notes] : [];
    return {
      title: m.title || m.title_en || "",
      tabLabel: m.tab_label || String(m.title || m.title_en || "").replace(/\s*총정리$/, ""),
      subtitle: m.title_en || "",
      chips: [
        ["증류소", m.distillery],
        ["지역", m.region],
        ["숙성", m.age_statement ? `${m.age_statement}년` : null],
        ["기간", m.year_range],
        ["배치", `${d.batches.length}개`],
        ["특징", flags.join(" · ") || null],
        ["확인일", m.last_verified],
      ],
      history: [],
      disclaimers: notes,
      eras: Array.isArray(d.eras) ? d.eras : [],
      items: d.batches.map((b) => {
        const casks = b.casks && typeof b.casks === "object"
          ? Object.entries(b.casks).map(([type, percentage]) => ({ type: CASK_NAMES[type] || type, percentage }))
          : null;
        return {
          number: b.batch,
          title: `${b.batch_label || "Batch " + b.batch} · ${b.bottling_month || b.release_year}`,
          period: b.bottling_month || b.release_year,
          bottlingYear: b.release_year,
          bottlingMonth: b.bottling_month,
          age: m.age_statement,
          abv: b.abv,
          casks,
          caskSummary: b.cask_summary,
          caskEstimated: b.cask_ratio_confirmed_on_label === false,
          summary: b.summary,
          note: b.note_ko,
          highlights: b.highlights || [],
          tasting: b.tasting_notes,
          era: b.era_id,
        };
      }),
    };
  }

  // ---- 키워드 검색 ----
  // 한글·영문 표기가 섞여 있어, 같은 뜻의 말은 어느 쪽으로 찾아도 나오게 한다.
  const SYNONYMS = [
    ["bourbon", "버번"],
    ["sherry", "셰리", "쉐리"],
    ["port", "포트"],
    ["rum", "럼"],
    ["burgundy", "버건디", "부르고뉴"],
    ["px", "pedro ximénez", "페드로 히메네즈", "페드로 히메네스"],
  ];

  function searchKey(text) {
    return String(text).toLowerCase().replace(/\s/g, "");
  }

  // 항목 안의 글자와 숫자를 모두 모은다
  function collectText(value, out) {
    if (value === null || value === undefined || typeof value === "boolean") return;
    if (typeof value === "object") Object.values(value).forEach((v) => collectText(v, out));
    else out.push(value);
  }

  function indexItem(s, r) {
    const { order, era, ...shown } = r;
    const out = [s.title, s.subtitle];
    collectText(shown, out);
    if (r.age) out.push(`${r.age}년`);
    if (r.abv) out.push(`${r.abv}%`);
    if (r.ppm) out.push(`${r.ppm}ppm`);
    let text = out.filter(Boolean).map(searchKey).join("|");
    SYNONYMS.forEach((group) => {
      // port가 support 같은 낱말에 걸리지 않도록 영문은 낱말 단위로 확인한다
      const raw = out.join(" ").toLowerCase();
      const hit = group.some((w) => (/^[a-z]+$/.test(w) ? new RegExp(`\\b${w}\\b`).test(raw) : raw.includes(w)));
      if (hit) text += "|" + group.map(searchKey).join("|");
    });
    return text;
  }

  // 여러 단어를 넣으면 모두 들어 있는 항목만 남긴다
  function matches(s, r) {
    const words = state.query.split(/\s+/).filter(Boolean).map(searchKey);
    if (!words.length) return true;
    r._text = r._text || indexItem(s, r);
    // "1월"이 "11월"에 걸리지 않도록 숫자+월은 앞자리까지 확인한다
    return words.every((w) => (/^\d+월$/.test(w) ? new RegExp(`(^|\\D)${w}`).test(r._text) : r._text.includes(w)));
  }

  function matchCount(s) {
    return (s.kind === "guide" ? allEditions(s) : s.items).filter((r) => matches(s, r)).length;
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function ratingValue(r) {
    const e = r.rating;
    if (!e) return null;
    if (typeof e.min === "number" && typeof e.max === "number") return (e.min + e.max) / 2;
    if (typeof e.max === "number") return e.max;
    if (typeof e.min === "number") return e.min;
    return null;
  }

  function orderOf(r) {
    return r.order ?? (typeof r.number === "number" ? r.number : 0);
  }

  const sorters = {
    release: (a, b) => orderOf(a) - orderOf(b),
    latest: (a, b) => orderOf(b) - orderOf(a),
    ppm: (a, b) => (b.ppm ?? -1) - (a.ppm ?? -1),
    abv: (a, b) => (b.abv ?? 0) - (a.abv ?? 0),
    rating: (a, b) => {
      const x = ratingValue(a);
      const y = ratingValue(b);
      if (x === null && y === null) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      return y - x;
    },
    rank: (a, b) => (a.rank10 ?? 999) - (b.rank10 ?? 999),
  };

  function caskClass(type) {
    const t = String(type || "").toLowerCase();
    if (t.includes("bourbon") || t.includes("버번")) return "wk-cask-bourbon";
    if (t.includes("sherry") || t.includes("셰리")) return "wk-cask-sherry";
    if (t.includes("port") || t.includes("포트")) return "wk-cask-port";
    if (t.includes("rum") || t.includes("럼")) return "wk-cask-rum";
    if (t.includes("burgundy") || t.includes("버건디")) return "wk-cask-burgundy";
    return "wk-cask-other";
  }

  function caskBar(casks, estimated) {
    const wrap = el("div", "wk-cask");
    const bar = el("div", "wk-cask-bar");
    const legend = el("div", "wk-cask-legend");
    casks.forEach((c) => {
      const pct = Number(c.percentage) || 0;
      const seg = el("span", "wk-cask-seg " + caskClass(c.type));
      seg.style.width = pct + "%";
      const label = c.label || `${c.type} ${pct}%`;
      seg.title = label;
      bar.appendChild(seg);
      const item = el("span", "wk-cask-item");
      item.appendChild(el("i", "wk-cask-dot " + caskClass(c.type)));
      item.appendChild(document.createTextNode(label));
      legend.appendChild(item);
    });
    if (estimated) legend.appendChild(el("span", "wk-tag", "비율 추정"));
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

  function ppmText(r) {
    if (r.ppm && r.ppmNote) return `${r.ppm} (${r.ppmNote})`;
    return r.ppm ? String(r.ppm) : r.ppmNote || "-";
  }

  function barleyText(b) {
    return b ? [b.variety, b.farm].filter(Boolean).join(" · ") : "";
  }

  function buildCard(r) {
    const card = el("article", "wk-card");

    const top = el("div", "wk-card-top");
    top.appendChild(el("h3", "wk-card-title", r.title));
    const ranks = el("div", "wk-ranks");
    if (r.rank10) ranks.appendChild(rankBadge("10년급 랭킹", r.rank10));
    if (r.rank5) ranks.appendChild(rankBadge("5년 이내 랭킹", r.rank5));
    top.appendChild(ranks);
    card.appendChild(top);

    const chips = el("div", "wk-chips");
    if (r.age) chips.appendChild(chip("숙성", `${r.age}년`));
    if (r.abv) chips.appendChild(chip("도수", `${r.abv}%`));
    if (r.ppm || r.ppmNote) chips.appendChild(chip("PPM", ppmText(r)));
    const bottles = fmtBottles(r.bottles);
    if (bottles) chips.appendChild(chip("생산량", bottles));
    if (r.bottlingYear) chips.appendChild(chip("병입", r.bottlingMonth || `${r.bottlingYear}`));
    card.appendChild(chips);

    if (r.highlights.length) {
      const hl = el("div", "wk-hls");
      r.highlights.forEach((t) => hl.appendChild(el("span", "wk-hl", t)));
      card.appendChild(hl);
    }

    const barley = barleyText(r.barley);
    if (barley) {
      const b = el("p", "wk-line");
      b.appendChild(el("span", "wk-line-label", "보리"));
      b.appendChild(document.createTextNode(barley));
      card.appendChild(b);
    }

    if (Array.isArray(r.casks) && r.casks.length) {
      const c = el("div", "wk-line");
      c.appendChild(el("span", "wk-line-label", "캐스크"));
      c.appendChild(caskBar(r.casks, r.caskEstimated));
      card.appendChild(c);
    } else if (r.caskSummary) {
      const c = el("p", "wk-line");
      c.appendChild(el("span", "wk-line-label", "캐스크"));
      c.appendChild(document.createTextNode(r.caskSummary));
      if (r.caskEstimated) c.appendChild(el("span", "wk-tag", "추정"));
      card.appendChild(c);
    }

    const rate = r.rating;
    if (rate && rate.display) {
      const p = el("p", "wk-line");
      p.appendChild(el("span", "wk-line-label", "WB 평점"));
      p.appendChild(el("strong", "wk-rating", rate.display));
      const tag = rate.tag || (rate.is_live_verified === false ? "추정" : "");
      if (tag) p.appendChild(el("span", "wk-tag", tag));
      card.appendChild(p);
    }

    if (r.keywords?.length) {
      const p = el("p", "wk-line");
      p.appendChild(el("span", "wk-line-label", "키워드"));
      p.appendChild(el("span", "wk-keywords", r.keywords.join(" · ")));
      card.appendChild(p);
    }
    if (r.summary) card.appendChild(el("p", "wk-review", r.summary));
    if (r.note) card.appendChild(el("p", "wk-note", r.note));

    if (r.tasting && (r.tasting.nose || r.tasting.palate || r.tasting.finish)) {
      const d = el("details", "wk-verify wk-tasting");
      d.appendChild(el("summary", null, "테이스팅 노트"));
      [["향", r.tasting.nose], ["맛", r.tasting.palate], ["피니시", r.tasting.finish]].forEach(([label, text]) => {
        if (!text) return;
        const row = el("p", "wk-tasting-row");
        row.appendChild(el("strong", null, label));
        row.appendChild(document.createTextNode(" " + text));
        d.appendChild(row);
      });
      card.appendChild(d);
    }

    if (Array.isArray(r.verify) && r.verify.length) {
      const d = el("details", "wk-verify");
      d.appendChild(el("summary", null, "확인 필요 항목"));
      const ul = el("ul");
      r.verify.forEach((t) => ul.appendChild(el("li", null, t)));
      d.appendChild(ul);
      card.appendChild(d);
    }
    return card;
  }

  function buildTable(items) {
    const has = (fn) => items.some((r) => fn(r));
    const cols = [
      ["배치", (r) => String(r.number), true],
      ["병입", (r) => r.period || "-", true],
      ["숙성", (r) => (r.age ? `${r.age}년` : "-"), has((r) => r.age)],
      ["도수", (r) => (r.abv ? `${r.abv}%` : "-"), true],
      ["PPM", (r) => ppmText(r), has((r) => r.ppm || r.ppmNote), "wk-td-ppm"],
      ["생산량", (r) => fmtBottles(r.bottles) || "-", has((r) => r.bottles)],
      ["보리", (r) => barleyText(r.barley) || "-", has((r) => r.barley)],
      ["캐스크", (r) => r.caskSummary || "-", true, "wk-td-wrap wk-td-narrow"],
      ["WB 평점", (r) => (r.rating?.display ? r.rating.display + (r.rating.tag ? ` (${r.rating.tag})` : "") : "-"), has((r) => r.rating)],
      ["10년급", (r) => (r.rank10 ? `${r.rank10}위` : "-"), has((r) => r.rank10)],
      ["특징", (r) => r.highlights.join(", ") || "-", has((r) => r.highlights.length), "wk-td-wrap"],
      ["설명", (r) => r.summary || "-", has((r) => r.summary), "wk-td-wrap"],
    ].filter((c) => c[2]);

    const wrap = el("div", "wk-table-wrap");
    const table = el("table", "wk-table");
    const head = el("tr");
    cols.forEach((c) => head.appendChild(el("th", null, c[0])));
    table.appendChild(el("thead")).appendChild(head);
    const body = el("tbody");
    items.forEach((r) => {
      const tr = el("tr");
      cols.forEach((c) => tr.appendChild(el("td", c[3] || null, c[1](r))));
      body.appendChild(tr);
    });
    table.appendChild(body);
    wrap.appendChild(table);
    return wrap;
  }

  // ---- 판 구분 가이드 ----
  function evalClass(ev) {
    if (!ev) return "";
    if (ev.recommended_for_drinking) return "wk-eval-good";
    return /강력/.test(ev.recommendation_label || "") ? "wk-eval-bad" : "wk-eval-warn";
  }

  function allEditions(s) {
    return s.groups.flatMap((g) => g.editions);
  }

  function buildFlow(s) {
    const box = el("section", "wk-flow");
    box.appendChild(el("h3", null, "어떤 판인지 구분하기"));
    const st = s._flow || (s._flow = { trail: [], step: s.flow[0]?.step, result: null });

    st.trail.forEach((t) => {
      const row = el("p", "wk-flow-trail");
      row.appendChild(el("span", "wk-flow-q", t.question));
      row.appendChild(document.createTextNode(" → "));
      row.appendChild(el("strong", null, t.answer));
      box.appendChild(row);
    });

    const reset = () => {
      s._flow = null;
      render();
    };

    if (st.result) {
      const res = el("div", "wk-flow-result");
      res.appendChild(el("p", "wk-flow-result-title", st.result));
      const hit = allEditions(s).find((e) => st.result.includes(e.name));
      if (hit) {
        const line = [hit.priceText ? `시세 ${hit.priceText}` : null, hit.evaluation?.recommendation_label].filter(Boolean).join(" · ");
        if (line) res.appendChild(el("p", "wk-flow-result-sub", line));
        if (hit.evaluation?.summary) res.appendChild(el("p", "wk-flow-result-sub", hit.evaluation.summary));
      }
      box.appendChild(res);
    } else {
      const step = s.flow.find((x) => x.step === st.step);
      if (step) {
        box.appendChild(el("p", "wk-flow-step", `STEP ${step.step} · ${step.target}`));
        box.appendChild(el("p", "wk-flow-check", step.check_point));
        const btns = el("div", "wk-flow-btns");
        step.branches.forEach((br) => {
          const b = el("button", "wk-flow-btn", br.condition);
          b.type = "button";
          b.title = br.result || "";
          b.addEventListener("click", () => {
            st.trail.push({ question: step.check_point, answer: br.condition });
            if (br.next_step) st.step = br.next_step;
            else st.result = br.result;
            render();
          });
          btns.appendChild(b);
        });
        box.appendChild(btns);
      }
    }

    if (st.trail.length) {
      const b = el("button", "wk-flow-reset", "처음부터 다시");
      b.type = "button";
      b.addEventListener("click", reset);
      box.appendChild(b);
    }
    return box;
  }

  function evalBadge(ev) {
    return ev && ev.recommendation_label ? el("span", "wk-eval " + evalClass(ev), ev.recommendation_label) : null;
  }

  function buildGuideCard(e) {
    const card = el("article", "wk-card");
    const top = el("div", "wk-card-top");
    top.appendChild(el("h3", "wk-card-title", e.name));
    const badge = evalBadge(e.evaluation);
    if (badge) top.appendChild(badge);
    card.appendChild(top);

    const chips = el("div", "wk-chips");
    chips.appendChild(chip("한국", e.group));
    if (e.priceText) chips.appendChild(chip("시세", e.priceText));
    card.appendChild(chips);

    if (e.mappingNote) card.appendChild(el("p", "wk-note", e.mappingNote));
    if (e.rule) card.appendChild(el("p", "wk-review", e.rule));

    e.details.forEach(([label, value]) => {
      const p = el("p", "wk-line");
      p.appendChild(el("span", "wk-line-label wk-line-label-wide", label));
      p.appendChild(document.createTextNode(value));
      card.appendChild(p);
    });

    if (e.characteristics.length) {
      const ul = el("ul", "wk-chars");
      e.characteristics.forEach((t) => ul.appendChild(el("li", null, t)));
      card.appendChild(ul);
    }
    if (e.priceNote) card.appendChild(el("p", "wk-verify", e.priceNote));
    return card;
  }

  function buildGuideTable(s, editions) {
    const cols = ["한국 세대", "대만 판", "시세(TWD)", "평가", "구분 포인트", "특징"];
    const wrap = el("div", "wk-table-wrap");
    const table = el("table", "wk-table");
    const head = el("tr");
    cols.forEach((c) => head.appendChild(el("th", null, c)));
    table.appendChild(el("thead")).appendChild(head);
    const body = el("tbody");
    editions.forEach((e) => {
      const tr = el("tr");
      tr.appendChild(el("td", null, e.group));
      tr.appendChild(el("td", null, e.name));
      tr.appendChild(el("td", "wk-td-ppm", e.priceText ? e.priceText.replace(/^\S+\s/, "") : "-"));
      const ev = el("td");
      const badge = evalBadge(e.evaluation);
      if (badge) ev.appendChild(badge);
      tr.appendChild(ev);
      tr.appendChild(el("td", "wk-td-wrap", e.rule || "-"));
      tr.appendChild(el("td", "wk-td-wrap", e.characteristics.join(" / ") || "-"));
      body.appendChild(tr);
    });
    table.appendChild(body);
    wrap.appendChild(table);
    return wrap;
  }

  function renderGuide(s) {
    listEl.innerHTML = "";
    listEl.className = "wk-list wk-guide";
    if (!state.query) listEl.appendChild(buildFlow(s));
    const editions = allEditions(s).filter((e) => matches(s, e));
    if (!editions.length) return;
    if (state.view === "table") {
      listEl.className = "wk-list wk-list-table wk-guide";
      listEl.appendChild(buildGuideTable(s, editions));
      return;
    }
    s.groups.forEach((g) => {
      const shown = g.editions.filter((e) => editions.includes(e));
      if (!shown.length) return;
      const h = el("div", "wk-era");
      const t = el("h3", null, g.name);
      const badge = evalBadge(g.evaluation);
      if (badge) {
        t.appendChild(document.createTextNode(" "));
        t.appendChild(badge);
      }
      h.appendChild(t);
      if (g.evaluation?.summary) h.appendChild(el("p", null, g.evaluation.summary));
      listEl.appendChild(h);
      shown.forEach((e) => listEl.appendChild(buildGuideCard(e)));
    });
  }

  // ---- 행사 일정 ----
  // 끝난 행사는 대만 날짜 기준으로 "종료"라고 표시한다
  function eventBadge(e) {
    const today = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
    if (e.endDate && e.endDate < today) return el("span", "wk-eval wk-eval-done", "종료");
    return el("span", "wk-eval " + (e.confirmed ? "wk-eval-good" : "wk-eval-warn"), e.statusText);
  }

  function eventLink(e) {
    const a = el("a", "wk-event-link", "공식 사이트 ↗");
    a.href = e.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    return a;
  }

  function buildEventCard(e) {
    const card = el("article", "wk-card");
    const top = el("div", "wk-card-top");
    top.appendChild(el("h3", "wk-card-title", e.name));
    top.appendChild(eventBadge(e));
    card.appendChild(top);
    if (e.nameLocal) card.appendChild(el("p", "wk-subtitle", e.nameLocal));
    const hl = el("div", "wk-hls");
    hl.appendChild(el("span", e.focused ? "wk-hl" : "wk-tag", e.category));
    card.appendChild(hl);
    [["일정", e.date], ["도시", e.city], ["장소", e.venue]].forEach(([label, value]) => {
      if (!value) return;
      const p = el("p", "wk-line");
      p.appendChild(el("span", "wk-line-label", label));
      p.appendChild(document.createTextNode(value));
      card.appendChild(p);
    });
    if (e.summary) card.appendChild(el("p", "wk-review", e.summary));
    if (e.note) card.appendChild(el("p", "wk-note", e.note));
    if (e.url) card.appendChild(eventLink(e));
    return card;
  }

  function buildEventTable(items) {
    const wrap = el("div", "wk-table-wrap");
    const table = el("table", "wk-table wk-event-table");
    const head = el("tr");
    ["일정", "행사", "상태", "구분", "도시", "장소", "설명", "링크"].forEach((c) => head.appendChild(el("th", null, c)));
    table.appendChild(el("thead")).appendChild(head);
    const body = el("tbody");
    items.forEach((e) => {
      const tr = el("tr");
      tr.appendChild(el("td", null, e.date));
      const name = el("td", "wk-td-wrap");
      name.appendChild(el("strong", null, e.name));
      if (e.nameLocal) name.appendChild(el("span", "wk-event-local", e.nameLocal));
      if (e.note) name.appendChild(el("span", "wk-event-note", "※ " + e.note));
      tr.appendChild(name);
      tr.appendChild(el("td")).appendChild(eventBadge(e));
      tr.appendChild(el("td")).appendChild(el("span", e.focused ? "wk-hl" : null, e.category));
      tr.appendChild(el("td", "wk-td-wrap wk-td-narrow", e.city));
      tr.appendChild(el("td", "wk-td-wrap", e.venue));
      tr.appendChild(el("td", "wk-td-wrap", e.summary || "-"));
      const link = tr.appendChild(el("td", null, e.url ? null : "-"));
      if (e.url) link.appendChild(eventLink(e));
      body.appendChild(tr);
    });
    table.appendChild(body);
    wrap.appendChild(table);
    return wrap;
  }

  function renderEvents(s) {
    const items = s.items.filter((e) => matches(s, e));
    const asTable = state.view === "table";
    listEl.innerHTML = "";
    listEl.className = asTable ? "wk-list wk-list-table" : "wk-list";
    if (!items.length) return;
    if (asTable) listEl.appendChild(buildEventTable(items));
    else items.forEach((e) => listEl.appendChild(buildEventCard(e)));
  }

  function renderSeriesTabs() {
    seriesTabsEl.innerHTML = "";
    seriesTabsEl.hidden = state.series.length <= 1;
    state.series.forEach((s, i) => {
      const count = state.query ? matchCount(s) : null;
      const label = count === null ? s.tabLabel : `${s.tabLabel} (${count})`;
      const btn = el("button", "tab-btn" + (i === state.active ? " active" : "") + (count === 0 ? " wk-tab-none" : ""), label);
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
    headEl.appendChild(el("h2", "wk-title", s.title));
    if (s.subtitle) headEl.appendChild(el("p", "wk-subtitle", s.subtitle));

    const meta = el("div", "wk-chips");
    s.chips.forEach(([label, value]) => {
      if (value) meta.appendChild(chip(label, String(value)));
    });
    headEl.appendChild(meta);

    if (s.source) {
      const a = el("a", "wk-source", `출처: ${s.source.channel || "영상"} · ${s.source.title || s.source.url} ↗`);
      a.href = s.source.url.replace(/^http:/, "https:");
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      headEl.appendChild(a);
    }

    if (s.history.length) {
      const d = el("details", "wk-history");
      d.open = true;
      d.appendChild(el("summary", null, "시리즈 히스토리"));
      s.history.forEach((t) => d.appendChild(el("p", null, t)));
      headEl.appendChild(d);
    }
    (s.images || []).forEach((img) => {
      const fig = el("figure", "wk-figure");
      const a = el("a");
      a.href = "whiskey_information/" + encodeURIComponent(img.file);
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.title = "눌러서 크게 보기";
      const pic = el("img");
      pic.src = a.href;
      pic.alt = img.caption_ko || s.title;
      a.appendChild(pic);
      fig.appendChild(a);
      if (img.caption_ko) fig.appendChild(el("figcaption", null, img.caption_ko));
      headEl.appendChild(fig);
    });
    (s.sections || []).forEach((sec) => {
      const d = el("details", "wk-history");
      d.open = Boolean(sec.open);
      d.appendChild(el("summary", null, sec.title));
      sec.rows.forEach(([heading, text]) => {
        const row = el("p");
        row.appendChild(el("strong", null, heading));
        row.appendChild(document.createTextNode(" " + text));
        d.appendChild(row);
      });
      headEl.appendChild(d);
    });
    if (s.disclaimers.length) {
      const d = el("details", "wk-disclaimer");
      d.appendChild(el("summary", null, "데이터 안내"));
      s.disclaimers.forEach((t) => d.appendChild(el("p", null, t)));
      headEl.appendChild(d);
    }
  }

  // 평점·랭킹 데이터가 없는 시리즈에서는 해당 정렬 항목을 숨긴다.
  function updateSortOptions(s) {
    const available = {
      release: true,
      latest: true,
      abv: s.items.some((r) => r.abv),
      ppm: s.items.some((r) => r.ppm),
      rating: s.items.some((r) => ratingValue(r) !== null),
      rank: s.items.some((r) => r.rank10),
    };
    [...sortEl.options].forEach((o) => {
      o.hidden = !available[o.value];
      o.disabled = !available[o.value];
    });
    if (!available[state.sort]) state.sort = "release";
    sortEl.value = state.sort;
  }

  function appendCards(s, items) {
    const groupByEra = (state.sort === "release" || state.sort === "latest") && s.eras.length;
    if (!groupByEra) {
      items.forEach((r) => listEl.appendChild(buildCard(r)));
      return;
    }
    const eraOrder = state.sort === "latest" ? [...s.eras].reverse() : s.eras;
    const used = new Set();
    eraOrder.forEach((era) => {
      const group = items.filter((r) => r.era === era.id);
      if (!group.length) return;
      group.forEach((r) => used.add(r));
      const h = el("div", "wk-era");
      h.appendChild(el("h3", null, era.name));
      if (era.description) h.appendChild(el("p", null, era.description));
      listEl.appendChild(h);
      group.forEach((r) => listEl.appendChild(buildCard(r)));
    });
    items.filter((r) => !used.has(r)).forEach((r) => listEl.appendChild(buildCard(r)));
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
    const found = matchCount(s);
    emptyEl.hidden = found > 0;
    if (state.query && !found) {
      emptyEl.textContent = state.series.some((x) => matchCount(x))
        ? "이 시리즈에는 검색 결과가 없습니다. 위에서 숫자가 있는 시리즈를 눌러 보세요."
        : "검색 결과가 없습니다.";
    } else {
      emptyEl.textContent = emptyText;
    }
    renderHead(s);
    sortEl.hidden = s.kind === "guide" || s.kind === "events";
    if (s.kind === "events") {
      renderEvents(s);
      return;
    }
    if (s.kind === "guide") {
      renderGuide(s);
      return;
    }
    updateSortOptions(s);
    const items = s.items.filter((r) => matches(s, r)).sort(sorters[state.sort]);
    listEl.innerHTML = "";
    if (!items.length) return;
    listEl.className = state.view === "table" ? "wk-list wk-list-table" : "wk-list";
    if (state.view === "table") listEl.appendChild(buildTable(items));
    else appendCards(s, items);
  }

  searchEl.addEventListener("input", () => {
    state.query = searchEl.value.trim();
    render();
  });
  setupRecentSearch(searchEl, "recentSearch_whiskey", root.querySelector(".wk-search"));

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
            return res.ok ? normalize(await res.json()) : null;
          } catch (e) {
            return null;
          }
        })
      );
      state.series = loaded.filter(Boolean);
    } catch (e) {
      state.series = [];
    }
    render();
  }

  load();
})();
