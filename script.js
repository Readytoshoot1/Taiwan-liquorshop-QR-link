const tabsEl = document.getElementById("tabs");
const gridEl = document.getElementById("grid");
const emptyEl = document.getElementById("empty");
const modalEl = document.getElementById("modal");
const modalImg = document.getElementById("modalImg");
const modalCaption = document.getElementById("modalCaption");
const modalClose = document.getElementById("modalClose");
const modalLinks = document.getElementById("modalLinks");
const modalNote = document.getElementById("modalNote");
const searchInput = document.getElementById("searchInput");
setupRecentSearch(searchInput, "recentSearch_qr", document.querySelector("#qr .search-wrap"));

let items = [];
let photoIndex = {};
let activeRegion = "전체";
let searchQuery = "";

searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value.trim().toLowerCase();
  renderGrid();
});

async function init() {
  const res = await fetch("manifest.json");
  items = await res.json();
  photoIndex = await fetch("photos.json")
    .then((r) => (r.ok ? r.json() : {}))
    .then((data) => data.shops || {})
    .catch(() => ({}));
  renderTabs();
  renderGrid();
}

function renderTabs() {
  const regions = ["전체", ...new Set(items.map((i) => i.region))];
  tabsEl.innerHTML = "";
  for (const region of regions) {
    const btn = document.createElement("button");
    btn.className = "tab-btn" + (region === activeRegion ? " active" : "");
    btn.textContent = region;
    btn.addEventListener("click", () => {
      activeRegion = region;
      renderTabs();
      renderGrid();
    });
    tabsEl.appendChild(btn);
  }
}

// 띄어쓰기와 '결재/결제' 표기 차이를 없애고 비교한다
function normalizeSearch(text) {
  return text.toLowerCase().replace(/\s/g, "").replaceAll("결재", "결제");
}

function renderGrid() {
  const filtered = items.filter((i) => {
    const matchRegion = activeRegion === "전체" || i.region === activeRegion;
    // 이름·지역·비고에서 찾는다. 여러 단어는 모두 포함해야 한다.
    const target = normalizeSearch([i.name, i.region, i.note || ""].join(" "));
    const matchQuery = searchQuery.split(/\s+/).every((word) => target.includes(normalizeSearch(word)));
    return matchRegion && matchQuery;
  });

  gridEl.innerHTML = "";
  emptyEl.hidden = filtered.length > 0;
  emptyEl.textContent = searchQuery ? "검색 결과가 없습니다." : "해당 지역에 등록된 QR코드가 없습니다.";

  for (const item of filtered) {
    const card = document.createElement("div");
    card.className = "card";

    const img = document.createElement("img");
    img.src = item.file;
    img.alt = `${item.region} ${item.name} QR코드`;
    img.loading = "lazy";

    const info = document.createElement("div");
    info.className = "card-info";
    info.innerHTML = `
      <div class="card-name">${item.name}</div>
      <div class="card-region">${item.region}</div>
    `;

    if (item.note) {
      const note = document.createElement("div");
      note.className = "card-note";
      note.textContent = item.note;
      info.appendChild(note);
    }

    const photoRow = createPhotoButtons(item, "card-link photo-btn");
    if (photoRow) {
      photoRow.className = "card-links";
      info.appendChild(photoRow);
    }

    if (item.links && item.links.length) {
      const linkRow = document.createElement("div");
      linkRow.className = "card-links";
      for (const { label, url } of item.links) {
        const linkBtn = document.createElement("a");
        linkBtn.className = "card-link";
        linkBtn.href = url;
        linkBtn.target = "_blank";
        linkBtn.rel = "noopener noreferrer";
        linkBtn.textContent = label;
        linkBtn.addEventListener("click", (e) => e.stopPropagation());
        linkRow.appendChild(linkBtn);
      }
      info.appendChild(linkRow);
    }

    card.appendChild(img);
    card.appendChild(info);
    card.addEventListener("click", () => openModal(item));
    gridEl.appendChild(card);
  }
}

function openModal(item) {
  modalImg.src = item.file;
  modalImg.alt = `${item.region} ${item.name} QR코드`;
  modalCaption.textContent = `${item.region} · ${item.name}`;
  modalNote.hidden = !item.note;
  modalNote.textContent = item.note || "";

  modalLinks.innerHTML = "";
  for (const { label, url } of item.links || []) {
    const a = document.createElement("a");
    a.className = "modal-link";
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = (item.links.length > 1 ? `${label} 바로 열기` : "링크 바로 열기");
    modalLinks.appendChild(a);
  }

  const photoRow = createPhotoButtons(item, "modal-link photo-btn");
  if (photoRow) modalLinks.append(...photoRow.children);

  modalEl.hidden = false;
}

// 촬영월별 "매장사진(YYMM)" 버튼. 사진 폴더 이름은 띄어쓰기 없이 맞춰 본다.
function createPhotoButtons(item, className) {
  const squash = (s) => s.replace(/\s/g, "");
  const shop = Object.keys(photoIndex).find((k) => squash(k) === squash(item.name));
  if (!shop) return null;
  const row = document.createElement("div");
  for (const month of Object.keys(photoIndex[shop]).sort().reverse()) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.textContent = `🔒 매장사진(${month})`;
    button.addEventListener("click", (e) => {
      e.stopPropagation();
      closeModal();
      openGallery(shop, month, item.name);
    });
    row.appendChild(button);
  }
  return row;
}

function closeModal() {
  modalEl.hidden = true;
  modalImg.src = "";
}

modalClose.addEventListener("click", closeModal);
modalEl.addEventListener("click", (e) => {
  if (e.target === modalEl) closeModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModal();
});

const mainTabs = document.querySelectorAll(".main-tab");
const panels = document.querySelectorAll(".panel");
mainTabs.forEach((btn) => {
  btn.addEventListener("click", () => {
    mainTabs.forEach((b) => b.classList.toggle("active", b === btn));
    panels.forEach((p) => (p.hidden = p.id !== btn.dataset.target));
  });
});

init();
