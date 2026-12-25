const TC_FALLBACK_RATES = { USD: 1, GBP: 0.78, EUR: 0.92, TWD: 32, JPY: 150, KRW: 1380 };
const TC_STORAGE_KEY = "taxCalcState_v1";

const tcRateInfo = document.getElementById("tcRateInfo");
const tcCurrency = document.getElementById("tcCurrency");
const tcShipping = document.getElementById("tcShipping");
const tcDiscount = document.getElementById("tcDiscount");
const tcRateGrid = document.getElementById("tcRateGrid");
const tcAddBottle = document.getElementById("tcAddBottle");
const tcBottleList = document.getElementById("tcBottleList");
const tcCartSummary = document.getElementById("tcCartSummary");
const tcResults = document.getElementById("tcResults");
const tcPerBottle = document.getElementById("tcPerBottle");

let tcState = {
  rates: { ...TC_FALLBACK_RATES },
  rateDate: "",
  currency: "USD",
  shipping: 50,
  discount: 0,
  bottles: [
    { id: 1, label: "", price: 100, volume: 700, abv: 50, qty: 1 },
  ],
};
let tcNextId = 2;

function tcLoadState() {
  try {
    const raw = localStorage.getItem(TC_STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved.currency) tcState.currency = saved.currency;
    if (typeof saved.shipping === "number") tcState.shipping = saved.shipping;
    if (typeof saved.discount === "number") tcState.discount = saved.discount;
    if (Array.isArray(saved.bottles) && saved.bottles.length) {
      tcState.bottles = saved.bottles;
      tcNextId = Math.max(...saved.bottles.map((b) => b.id)) + 1;
    }
    if (saved.rates) tcState.rates = { ...tcState.rates, ...saved.rates };
  } catch (e) {
    // 저장된 값이 깨졌으면 기본값 사용
  }
}

function tcSaveState() {
  try {
    localStorage.setItem(
      TC_STORAGE_KEY,
      JSON.stringify({
        currency: tcState.currency,
        shipping: tcState.shipping,
        discount: tcState.discount,
        bottles: tcState.bottles,
        rates: tcState.rates,
      })
    );
  } catch (e) {
    // localStorage 사용 불가 시 조용히 무시 (계산 자체는 계속 동작)
  }
}

function tcCrossRate(from, to) {
  return tcState.rates[to] / tcState.rates[from];
}

async function tcFetchRates() {
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD");
    const data = await res.json();
    if (data.result !== "success" && !data.rates) throw new Error("bad response");
    const r = data.rates;
    tcState.rates = {
      USD: 1,
      GBP: r.GBP ?? TC_FALLBACK_RATES.GBP,
      EUR: r.EUR ?? TC_FALLBACK_RATES.EUR,
      TWD: r.TWD ?? TC_FALLBACK_RATES.TWD,
      JPY: r.JPY ?? TC_FALLBACK_RATES.JPY,
      KRW: r.KRW ?? TC_FALLBACK_RATES.KRW,
    };
    tcState.rateDate = data.time_last_update_utc || "";
    tcRateInfo.textContent = tcState.rateDate
      ? `실시간 환율 적용됨 (기준: ${tcState.rateDate})`
      : "실시간 환율 적용됨";
  } catch (e) {
    tcRateInfo.textContent = "환율 API 호출 실패 — 기본 환율을 사용합니다 (아래에서 직접 수정 가능)";
  }
  tcRenderRateGrid();
  tcCalcAll();
}

function tcFormat(n, decimals = 0) {
  if (!isFinite(n)) return "-";
  return n.toLocaleString("ko-KR", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

const TC_CURRENCY_SYMBOL = { USD: "$", GBP: "£", EUR: "€", TWD: "NT$", JPY: "¥", KRW: "₩" };

function tcRenderRateGrid() {
  tcRateGrid.innerHTML = "";
  const labels = { GBP: "GBP → USD", EUR: "EUR → USD", TWD: "USD → TWD", JPY: "USD → JPY", KRW: "USD → KRW" };
  for (const key of ["GBP", "EUR", "TWD", "JPY", "KRW"]) {
    const wrap = document.createElement("label");
    wrap.className = "tc-rate-item";
    const span = document.createElement("span");
    span.textContent = labels[key];
    const input = document.createElement("input");
    input.type = "number";
    input.step = "0.0001";
    input.className = "select-input";
    input.value = tcState.rates[key];
    input.addEventListener("input", (e) => {
      const v = parseFloat(e.target.value);
      if (!isNaN(v) && v > 0) {
        tcState.rates[key] = v;
        tcSaveState();
        tcCalcAll();
      }
    });
    wrap.appendChild(span);
    wrap.appendChild(input);
    tcRateGrid.appendChild(wrap);
  }
}

function tcRenderBottleList() {
  tcBottleList.innerHTML = "";
  for (const b of tcState.bottles) {
    const row = document.createElement("div");
    row.className = "tc-bottle-row";

    row.appendChild(tcField("보틀명(선택)", "text", b.label, (v) => (b.label = v), "tc-w-label"));
    row.appendChild(tcField(`병당 가격 (${tcState.currency})`, "number", b.price, (v) => (b.price = parseFloat(v) || 0)));
    row.appendChild(tcField("용량(ml)", "number", b.volume, (v) => (b.volume = parseFloat(v) || 0)));
    row.appendChild(tcField("도수(%)", "number", b.abv, (v) => (b.abv = parseFloat(v) || 0)));
    const qtyField = tcField("수량", "number", b.qty, (v) => (b.qty = Math.max(0, parseInt(v) || 0)));
    const qtyInput = qtyField.querySelector("input");
    // 병 수는 1병 단위. 직접 입력한 소수·음수는 입력을 마치면 정수로 바꿔 보여준다.
    qtyInput.step = "1";
    qtyInput.inputMode = "numeric";
    qtyInput.addEventListener("change", () => (qtyInput.value = b.qty));
    row.appendChild(qtyField);

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "tc-del-btn";
    delBtn.textContent = "삭제";
    delBtn.addEventListener("click", () => {
      tcState.bottles = tcState.bottles.filter((x) => x.id !== b.id);
      tcSaveState();
      tcRenderBottleList();
      tcCalcAll();
    });
    row.appendChild(delBtn);

    tcBottleList.appendChild(row);
  }
}

function tcField(labelText, type, value, onChange, extraClass) {
  const wrap = document.createElement("label");
  wrap.className = "tc-field" + (extraClass ? " " + extraClass : "");
  const span = document.createElement("span");
  span.textContent = labelText;
  const input = document.createElement("input");
  input.type = type;
  input.className = "select-input";
  input.value = value;
  if (type === "number") {
    input.step = "0.01";
    input.min = "0";
  }
  input.addEventListener("input", (e) => {
    onChange(e.target.value);
    tcSaveState();
    tcCalcAll();
  });
  wrap.appendChild(span);
  wrap.appendChild(input);
  return wrap;
}

function tcCartTotals() {
  const totalBottles = tcState.bottles.reduce((s, b) => s + (b.qty || 0), 0);
  const totalVolumeL = tcState.bottles.reduce((s, b) => s + ((b.volume || 0) / 1000) * (b.qty || 0), 0);
  const productTotal = tcState.bottles.reduce((s, b) => s + (b.price || 0) * (b.qty || 0), 0);
  return { totalBottles, totalVolumeL, productTotal };
}

// 줄(보틀)별 상품가(쿠폰 반영)와 배송비 몫. 배송비는 병수대로 균등 배분한다.
function tcLineShares(bottles, shipping) {
  const totalQty = bottles.reduce((s, b) => s + (b.qty || 0), 0);
  return bottles.map((b) => ({
    qty: b.qty || 0,
    product: (b.price || 0) * (b.qty || 0) * (1 - tcState.discount / 100),
    ship: totalQty > 0 ? (shipping * (b.qty || 0)) / totalQty : 0,
  }));
}

function tcCalcTaiwan(productTotal, shipping, bottles) {
  const cifTwd = (productTotal + shipping) * tcCrossRate(tcState.currency, "TWD");
  let liquorTax = 0;
  const items = bottles.map((b) => {
    const volL = (b.volume || 0) / 1000;
    const t = volL * (b.abv || 0) * 2.5 * (b.qty || 0);
    liquorTax += t;
    return { label: b.label || "(이름 없음)", tax: t };
  });
  const vat = (cifTwd + liquorTax) * 0.05;
  const taxSub = liquorTax + vat;
  const twdRate = tcCrossRate(tcState.currency, "TWD");
  const twShares = tcLineShares(bottles, shipping);
  const lineTaxes = items.map((it, i) => it.tax + 0.05 * ((twShares[i].product + twShares[i].ship) * twdRate + it.tax));
  const totalVolumeL = bottles.reduce((s, b) => s + ((b.volume || 0) / 1000) * (b.qty || 0), 0);
  let dhlFee = Math.max(420, taxSub * 0.02);
  const isFormal = cifTwd > 50000;
  if (isFormal) dhlFee += 1000;
  const flags = [];
  if (totalVolumeL > 5) flags.push({ level: "red", text: "개인 통관 한도(5L) 초과: 반입 불가 (수입업 면허 필요)" });
  const clearance = isFormal
    ? { type: "formal", label: "정식통관 (G1)", note: "CIF NT$50,000 초과 — 서면 위임장 + 관세사 수수료 NT$1,000 추가" }
    : { type: "simple", label: "간이통관", note: "CIF NT$50,000 이하 — 서류 없이 DHL이 대납·통관" };
  return { currency: "TWD", cif: cifTwd, items, lines: [["담배·주류세", liquorTax], ["영업세(5%)", vat]], taxSub, dhlFee, flags, clearance, lineTaxes };
}

// 개인 사용 수입의 과세가격은 (배송비가 따로 적혀 있으면 뺀) 상품가 × 60%.
// 과세가격 1만 엔 이하면 관세·소비세는 면제되고 주세는 부과된다 (일본 세관 안내).
const TC_JP_EXEMPT_JPY = 10000;

// 일본 세관 방식의 절사: 과세가격·소비세 과세표준은 1,000엔 미만, 각 세액은 100엔 미만 버린다.
// DHL 일본 수입 대행 수수료(Duty Tax Processing): 비계약 고객은 2,200엔(세금 포함)과 납부세액 2% 중 큰 금액.
// 실제 청구서(주세 700 + 소비세 6,000 + 지방소비세 1,600 = 8,300엔, 수수료 2,200엔)와 맞춰 검증함.
const TC_JP_DHL_MIN_JPY = 2200;
const tcFloorTo = (n, unit) => Math.floor(n / unit + 1e-9) * unit;

function tcCalcJapan(productTotal, shipping, bottles) {
  const jpyRate = tcCrossRate(tcState.currency, "JPY");
  const cifJpy = (productTotal + shipping) * jpyRate;
  const base = productTotal * jpyRate * 0.6;
  let rawLiquorTax = 0;
  const items = bottles.map((b) => {
    const volL = (b.volume || 0) / 1000;
    const abv = b.abv || 0;
    const perL = abv <= 37 ? 370 : 370 + (abv - 37) * 10;
    const t = perL * volL * (b.qty || 0);
    rawLiquorTax += t;
    return { label: b.label || "(이름 없음)", tax: t };
  });
  const liquorTax = tcFloorTo(rawLiquorTax, 100);
  const exempt = base > 0 && base <= TC_JP_EXEMPT_JPY + 1e-6;
  const taxable = tcFloorTo(tcFloorTo(base, 1000) + liquorTax, 1000);
  const consumptionTax = exempt ? 0 : tcFloorTo(taxable * 0.078, 100);
  const localTax = exempt ? 0 : tcFloorTo((consumptionTax * 22) / 78, 100);
  const taxSub = liquorTax + consumptionTax + localTax;
  // 절사 때문에 병별 계산액을 그대로 더하면 합계와 어긋나므로, 병별 계산액 비율로 합계를 나눈다.
  const jpShares = tcLineShares(bottles, shipping);
  const weights = items.map((it, i) => it.tax + (exempt ? 0 : 0.1 * (0.6 * jpShares[i].product * jpyRate + it.tax)));
  const weightSum = weights.reduce((s, w) => s + w, 0);
  const lineTaxes = weights.map((w) => (weightSum > 0 ? (taxSub * w) / weightSum : 0));
  const totalVolumeL = bottles.reduce((s, b) => s + ((b.volume || 0) / 1000) * (b.qty || 0), 0);
  const dhlFee = Math.max(TC_JP_DHL_MIN_JPY, taxSub * 0.02);
  const isFormal = base > 200000;
  const flags = [];
  if (exempt) flags.push({ level: "green", text: "소액면세: 소비세 면제 (주세는 부과)" });
  if (totalVolumeL > 10) flags.push({ level: "red", text: "개인 자가사용 한도 초과 주의 (후생성 식품위생법 대상 우려)" });
  const baseText = `과세가격 ¥${tcFormat(base)} (상품가×60%, 배송비 제외)`;
  const clearance = isFormal
    ? { type: "formal", label: "정식통관", note: `${baseText} · 20만 엔 초과 — 일반 정식 수입신고 대상` }
    : { type: "simple", label: "간이통관", note: `${baseText} · 20만 엔 이하 — 간이신고 · 소액면세 기준 1만 엔 이하 · 세액 100엔 미만 절사` };
  return {
    currency: "JPY",
    cif: cifJpy,
    items,
    lines: [
      ["주세(100엔 미만 절사)", liquorTax],
      [exempt ? "소비세(면제)" : "소비세(국세 7.8%)", consumptionTax],
      [exempt ? "지방소비세(면제)" : "지방소비세(2.2%)", localTax],
    ],
    taxSub,
    dhlFee,
    flags,
    clearance,
    lineTaxes,
  };
}

// 주류 소액면세: 물품가격(국제배송비 제외) US$150 이하 + 1병 + 1L 이하이면
// 관세·부가세만 면제되고 주세·교육세는 부과된다 (관세청 해외직구 안내).
const TC_KR_EXEMPT_USD = 150;

function tcCalcKorea(productTotal, shipping, totalBottles, totalVolumeL, bottles) {
  const cifKrw = (productTotal + shipping) * tcCrossRate(tcState.currency, "KRW");
  const productUsd = productTotal * tcCrossRate(tcState.currency, "USD");
  const reasons = [];
  if (productUsd > TC_KR_EXEMPT_USD + 1e-9) reasons.push("물품가격 US$150 초과");
  if (totalBottles > 1) reasons.push("2병 이상");
  if (totalVolumeL > 1) reasons.push("1L 초과");
  const exempt = totalBottles === 1 && reasons.length === 0;

  const duty = exempt ? 0 : cifKrw * 0.2;
  const liquorTax = (cifKrw + duty) * 0.72;
  const eduTax = liquorTax * 0.3;
  const vat = exempt ? 0 : (cifKrw + duty + liquorTax + eduTax) * 0.1;
  const taxSub = duty + liquorTax + eduTax + vat;
  const dhlFee = Math.max(18700, taxSub * 0.02);
  const krwRate = tcCrossRate(tcState.currency, "KRW");
  const lineTaxes = tcLineShares(bottles, shipping).map((share) => {
    const lineCif = (share.product + share.ship) * krwRate;
    const lineDuty = exempt ? 0 : lineCif * 0.2;
    const lineLiquor = (lineCif + lineDuty) * 0.72;
    const lineEdu = lineLiquor * 0.3;
    const lineVat = exempt ? 0 : (lineCif + lineDuty + lineLiquor + lineEdu) * 0.1;
    return lineDuty + lineLiquor + lineEdu + lineVat;
  });

  const flags = [];
  if (exempt) flags.push({ level: "green", text: "소액면세: 관세·부가세 면제 (주세·교육세는 부과)" });
  else if (reasons.length) flags.push({ level: "yellow", text: `소액면세 제외(${reasons.join(", ")}): 전액 과세` });
  const clearance = {
    type: "formal",
    label: "정식통관",
    note: `주류는 금액과 무관하게 수입신고 대상 · 면세 판단 물품가격 US$${productUsd.toFixed(2)} (국제배송비 제외, 기준 US$150 · 1병 · 1L 이하)`,
  };
  return {
    currency: "KRW",
    cif: cifKrw,
    items: [],
    lines: [
      [exempt ? "관세(면제)" : "관세(20%)", duty],
      ["주세(72%)", liquorTax],
      ["교육세(30%)", eduTax],
      [exempt ? "부가세(면제)" : "부가세(10%)", vat],
    ],
    taxSub,
    dhlFee,
    flags,
    clearance,
    lineTaxes,
  };
}

function tcRenderResultCard(countryName, result, productTotal, shipping) {
  const card = document.createElement("div");
  card.className = "tc-result-card";

  const sym = TC_CURRENCY_SYMBOL[result.currency];
  const localTotal = result.taxSub + result.dhlFee;
  const finalKrw =
    (productTotal + shipping) * tcCrossRate(tcState.currency, "KRW") +
    localTotal * tcCrossRate(result.currency, "KRW");

  const head = document.createElement("div");
  head.className = "tc-result-head";
  head.innerHTML = `<h4>${countryName}</h4>`;
  const clearanceBadge = document.createElement("span");
  clearanceBadge.className = "tc-flag tc-clearance-" + result.clearance.type;
  clearanceBadge.textContent = result.clearance.label;
  head.appendChild(clearanceBadge);
  for (const f of result.flags) {
    const badge = document.createElement("span");
    badge.className = "tc-flag tc-flag-" + f.level;
    badge.textContent = f.text;
    head.appendChild(badge);
  }
  card.appendChild(head);

  const clearanceNote = document.createElement("p");
  clearanceNote.className = "tc-clearance-note";
  clearanceNote.textContent = result.clearance.note;
  card.appendChild(clearanceNote);

  const body = document.createElement("div");
  body.className = "tc-result-body";
  body.innerHTML = `
    <div class="tc-result-line"><span>세금 소계</span><b>${sym}${tcFormat(result.taxSub)}</b></div>
    <div class="tc-result-line"><span>DHL 수수료</span><b>${sym}${tcFormat(result.dhlFee)}</b></div>
    <div class="tc-result-line tc-result-main"><span>현지 총 납부액</span><b>${sym}${tcFormat(localTotal)}</b></div>
    <div class="tc-result-line tc-result-final"><span>최종 총비용 (환산)</span><b>₩${tcFormat(finalKrw)}</b></div>
  `;
  card.appendChild(body);

  const details = document.createElement("details");
  details.className = "tc-accordion";
  const summary = document.createElement("summary");
  summary.textContent = "세부 내역 보기";
  details.appendChild(summary);
  const detailBody = document.createElement("div");
  detailBody.className = "tc-detail-body";
  for (const [label, val] of result.lines) {
    detailBody.appendChild(tcDetailLine(label, `${sym}${tcFormat(val)}`));
  }
  if (result.items.length) {
    const sep = document.createElement("div");
    sep.className = "tc-detail-sep";
    sep.textContent = "품목별 주류세";
    detailBody.appendChild(sep);
    for (const it of result.items) {
      detailBody.appendChild(tcDetailLine(it.label, `${sym}${tcFormat(it.tax)}`));
    }
  }
  details.appendChild(detailBody);
  card.appendChild(details);

  return card;
}

function tcDetailLine(label, value) {
  const line = document.createElement("div");
  line.className = "tc-detail-line";
  line.innerHTML = `<span>${label}</span><span>${value}</span>`;
  return line;
}

// 소수 값들을 정수로 바꾸되 합이 target과 정확히 같도록 소수 부분이 큰 순서로 1원씩 올린다.
function tcDistribute(values, target) {
  const floors = values.map((v) => Math.floor(v + 1e-9));
  let remainder = target - floors.reduce((s, v) => s + v, 0);
  const order = values
    .map((v, i) => [v - floors[i], i])
    .sort((a, b) => b[0] - a[0] || a[1] - b[1])
    .map((pair) => pair[1]);
  for (let k = 0; remainder > 0 && order.length; k = (k + 1) % order.length, remainder--) floors[order[k]] += 1;
  return floors;
}

// 병별 총비용 표 (원화). 배송비·DHL 수수료는 병수대로 균등 배분, 세금은 병별 계산.
function tcRenderPerBottle(countries) {
  tcPerBottle.innerHTML = "";
  const bottles = tcState.bottles;
  const totalQty = bottles.reduce((s, b) => s + (b.qty || 0), 0);
  if (totalQty === 0) return;
  const shares = tcLineShares(bottles, tcState.shipping);
  const toKrw = tcCrossRate(tcState.currency, "KRW");
  const won = (n) => "₩" + tcFormat(n);

  const title = document.createElement("h3");
  title.textContent = "병별 총비용 (원화 환산)";
  tcPerBottle.appendChild(title);
  const note = document.createElement("p");
  note.className = "tc-perbottle-note";
  note.textContent = "배송비와 DHL 수수료는 병수대로 균등 배분하고, 세금은 병별로 계산했습니다. 일본은 세액 절사를 반영해 병별 계산액 비율로 나눴습니다.";
  tcPerBottle.appendChild(note);

  for (const [name, result] of countries) {
    const localToKrw = tcCrossRate(result.currency, "KRW");
    const rows = [];
    bottles.forEach((b, i) => {
      if (!shares[i].qty) return;
      const product = shares[i].product * toKrw;
      const ship = shares[i].ship * toKrw;
      const tax = result.lineTaxes[i] * localToKrw;
      const fee = ((result.dhlFee * shares[i].qty) / totalQty) * localToKrw;
      const total = product + ship + tax + fee;
      rows.push({ label: b.label || `위스키 ${i + 1}`, qty: shares[i].qty, product, ship, tax, fee, total, each: total / shares[i].qty });
    });
    // 칸마다 따로 반올림하면 가로·세로 합이 1~2원씩 어긋나므로, 열 합계를 먼저 정수로 정하고 그 안에서 병별로 나눈다.
    const keys = ["product", "ship", "tax", "fee"];
    const columnSums = keys.map((k) => rows.reduce((s, r) => s + r[k], 0));
    const columnInts = tcDistribute(columnSums, Math.round(columnSums.reduce((s, v) => s + v, 0)));
    keys.forEach((k, j) => {
      const ints = tcDistribute(rows.map((r) => r[k]), columnInts[j]);
      rows.forEach((r, i) => (r[k] = ints[i]));
    });
    rows.forEach((r) => {
      r.total = r.product + r.ship + r.tax + r.fee;
      r.each = Math.round(r.total / r.qty);
    });
    const sum = (key) => rows.reduce((s, r) => s + r[key], 0);

    const block = document.createElement("div");
    block.className = "tc-perbottle-block";
    const heading = document.createElement("h4");
    heading.textContent = name;
    block.appendChild(heading);
    const wrap = document.createElement("div");
    wrap.className = "tc-table-wrap";
    const table = document.createElement("table");
    table.className = "tc-table";
    const head = ["보틀", "수량", "상품가", "배송비", "세금", "DHL 수수료", "합계", "병당"];
    const thead = document.createElement("thead");
    thead.innerHTML = "<tr>" + head.map((h) => `<th>${h}</th>`).join("") + "</tr>";
    table.appendChild(thead);
    const tbody = document.createElement("tbody");
    for (const r of rows) {
      const tr = document.createElement("tr");
      const first = document.createElement("th");
      first.scope = "row";
      first.textContent = r.label;
      tr.appendChild(first);
      for (const text of [r.qty, won(r.product), won(r.ship), won(r.tax), won(r.fee), won(r.total), won(r.each)]) {
        const td = document.createElement("td");
        td.textContent = text;
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    const foot = document.createElement("tr");
    foot.className = "tc-table-total";
    foot.innerHTML = `<th scope="row">합계</th><td>${totalQty}</td><td>${won(sum("product"))}</td><td>${won(sum("ship"))}</td><td>${won(sum("tax"))}</td><td>${won(sum("fee"))}</td><td>${won(sum("total"))}</td><td>${won(Math.round(sum("total") / totalQty))}</td>`;
    tbody.appendChild(foot);
    table.appendChild(tbody);
    wrap.appendChild(table);
    block.appendChild(wrap);
    tcPerBottle.appendChild(block);
  }
}

function tcCalcAll() {
  const { totalBottles, totalVolumeL, productTotal: listTotal } = tcCartTotals();
  // 쿠폰은 상품가에만 적용한다. 세금·면세 판단은 할인 후 실제 결제하는 가격 기준.
  const discountAmount = (listTotal * tcState.discount) / 100;
  const productTotal = listTotal - discountAmount;
  const sym = TC_CURRENCY_SYMBOL[tcState.currency];
  const money = (n) => sym + tcFormat(n, Number.isInteger(n) ? 0 : 2);
  const priceText = discountAmount > 0
    ? `상품 총액 ${money(listTotal)} − 쿠폰 ${tcState.discount}%(${money(discountAmount)}) = ${money(productTotal)}`
    : `상품 총액 ${money(listTotal)}`;
  tcCartSummary.textContent = `총 ${totalBottles}병 · ${totalVolumeL.toFixed(2)}L · ${priceText} · 배송비 포함 ${money(productTotal + tcState.shipping)}`;

  const tw = tcCalcTaiwan(productTotal, tcState.shipping, tcState.bottles);
  const jp = tcCalcJapan(productTotal, tcState.shipping, tcState.bottles);
  const kr = tcCalcKorea(productTotal, tcState.shipping, totalBottles, totalVolumeL, tcState.bottles);

  tcResults.innerHTML = "";
  tcResults.appendChild(tcRenderResultCard("🇹🇼 대만", tw, productTotal, tcState.shipping));
  tcResults.appendChild(tcRenderResultCard("🇯🇵 일본", jp, productTotal, tcState.shipping));
  tcResults.appendChild(tcRenderResultCard("🇰🇷 한국 (비교용)", kr, productTotal, tcState.shipping));
  tcRenderPerBottle([["🇹🇼 대만", tw], ["🇯🇵 일본", jp], ["🇰🇷 한국 (비교용)", kr]]);
}

tcCurrency.addEventListener("change", (e) => {
  tcState.currency = e.target.value;
  tcSaveState();
  tcRenderBottleList();
  tcCalcAll();
});

tcShipping.addEventListener("input", (e) => {
  tcState.shipping = parseFloat(e.target.value) || 0;
  tcSaveState();
  tcCalcAll();
});

tcDiscount.addEventListener("input", (e) => {
  const value = Math.min(100, Math.max(0, parseFloat(e.target.value) || 0));
  if (e.target.value !== "" && value !== parseFloat(e.target.value)) e.target.value = value;
  tcState.discount = value;
  tcSaveState();
  tcCalcAll();
});

tcAddBottle.addEventListener("click", () => {
  tcState.bottles.push({ id: tcNextId++, label: "", price: 0, volume: 700, abv: 50, qty: 1 });
  tcSaveState();
  tcRenderBottleList();
  tcCalcAll();
});

function tcInit() {
  tcLoadState();
  tcCurrency.value = tcState.currency;
  tcShipping.value = tcState.shipping;
  tcDiscount.value = tcState.discount || "";
  tcRenderRateGrid();
  tcRenderBottleList();
  tcCalcAll();
  tcFetchRates();
}

tcInit();
