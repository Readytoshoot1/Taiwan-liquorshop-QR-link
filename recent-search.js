// 검색창 아래에 최근 검색어를 보여준다. 브라우저(localStorage)에만 저장되어 기기·브라우저마다 따로 쌓인다.
const RECENT_MAX = 8;
const RECENT_SAVE_DELAY_MS = 1500;

function setupRecentSearch(input, storageKey, placeAfter) {
  const box = document.createElement("div");
  box.className = "recent-searches";
  box.hidden = true;
  placeAfter.insertAdjacentElement("afterend", box);

  const load = () => {
    try {
      const list = JSON.parse(localStorage.getItem(storageKey) || "[]");
      return Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
    } catch {
      return [];
    }
  };
  const save = (list) => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(list));
    } catch {
      // 저장이 막힌 브라우저에서는 이번 화면에서만 동작한다
    }
  };

  function render() {
    const list = load();
    box.innerHTML = "";
    box.hidden = input.value.trim() !== "" || list.length === 0;
    if (box.hidden) return;

    const label = document.createElement("span");
    label.className = "recent-label";
    label.textContent = "최근 검색";
    box.appendChild(label);
    for (const term of list) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "recent-chip";
      chip.textContent = term;
      chip.addEventListener("click", () => {
        input.value = term;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        remember(term);
        input.focus();
      });
      box.appendChild(chip);
    }
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "recent-clear";
    clear.textContent = "지우기";
    clear.addEventListener("click", () => {
      save([]);
      render();
    });
    box.appendChild(clear);
  }

  function remember(raw) {
    const term = raw.trim().replace(/\s+/g, " ");
    if (!term) return;
    const list = load().filter((x) => x.toLowerCase() !== term.toLowerCase());
    list.unshift(term);
    save(list.slice(0, RECENT_MAX));
    render();
  }

  // 한 글자씩 입력하는 중간 값은 저장하지 않는다: 엔터, 입력창을 벗어남, 잠시 멈춤일 때만 저장
  let timer = null;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    render();
    timer = setTimeout(() => remember(input.value), RECENT_SAVE_DELAY_MS);
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      clearTimeout(timer);
      remember(input.value);
    }
  });
  input.addEventListener("blur", () => {
    clearTimeout(timer);
    remember(input.value);
  });

  render();
}
