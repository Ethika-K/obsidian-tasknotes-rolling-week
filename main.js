/* TaskNotes Rolling Week — 정식판 0.1.0
 * 21일을 그려 7일씩 보여 주고, 처음·Today에는 오늘을 4번째 칸에 둔다.
 * 하루 단위로 스냅하고, 스크롤이 멈추면 시작일을 옮겨 가운데로 되돌린다.
 * 카드 동작은 TaskNotes에 맡기고, 모든 주간 보기의 주말·오늘 띠를 칠한다.
 * TaskNotes 내부 의존점:
 * _children 트리, calendar.gotoDate/getDate/setOptions,
 * .tnc-tg·--tnc-ncols·.tnc-tg-scroll·.tnc-allday-layer·.tnc-dh.is-weekend/.is-today·.tnc-btn-today/prev/next
 */
const obsidian = require("obsidian");

const SHOW = 7;          // 화면에 보이는 날 수
const WANT = 21;         // TaskNotes에 그리게 할 날 수 (앞뒤 7일 여유)
const MIN_COLS = 14;     // 이 이상 날짜 칸 = 「롤링 주간」 보기(설정값 14)로 본다

const centerOf = (n) => Math.floor((n - SHOW) / 2);

function stepAnchor(anchor, days) {
  const date = new Date(anchor);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return date;
}

function anchorForToday(now, n) {
  return stepAnchor(now, -(centerOf(n) + 3));
}

function bandStops(cells, baseLeft) {
  return cells.map(({ left, right, today }) => {
    const a = Math.round(left - baseLeft), b = Math.round(right - baseLeft);
    const c = today ? "var(--tn-today-bg)" : "var(--tn-weekend-bg)";
    return `transparent ${a}px, ${c} ${a}px, ${c} ${b}px, transparent ${b}px`;
  }).join(",");
}

module.exports = class RollingWeekPlugin extends obsidian.Plugin {
  onload() {
    this.attached = new WeakSet();
    this.initialized = new WeakSet();   // 처음 위치를 잡은 캘린더 인스턴스
    this.toolbarDocs = new WeakSet();
    this.warned = new WeakSet();        // 캘린더 격자 인스턴스마다 한 번만 경고
    this.widenTried = new WeakSet();    // 21일로 넓히기를 시도한 격자
    this.busy = false;
    this.registerInterval(window.setInterval(() => this.scan(), 400));
    this.app.workspace.onLayoutReady(() => this.scan());
  }

  onToolbar(evt) {
    // 팝아웃의 요소는 그 문서의 Element로 판별한다.
    const ElementType = evt.target?.ownerDocument?.defaultView?.Element;
    const btn = ElementType && evt.target instanceof ElementType ? evt.target.closest(".tnc-btn-today, .tnc-btn-prev, .tnc-btn-next") : null;
    if (!btn) return;
    const root = btn.closest(".advanced-calendar-view");
    if (!root || !root.classList.contains("tn-rolling")) return;
    const tg = root.querySelector(".tnc-tg");
    const view = tg && this.findView(tg);
    if (!view) { if (tg) this.fallback(tg); return; }
    evt.preventDefault();
    evt.stopImmediatePropagation();
    const n = parseInt(tg.style.getPropertyValue("--tnc-ncols"), 10) || WANT;
    let date;
    if (btn.classList.contains("tnc-btn-today")) {
      // 오늘이 보이는 7칸의 가운데(4번째)에 오게
      date = anchorForToday(new Date(), n);
    } else {
      date = stepAnchor(view.calendar.getDate(), btn.classList.contains("tnc-btn-next") ? 7 : -7);
    }
    this.shiftTo(view, date, n < WANT);
  }

  onunload() {
    for (const doc of this.docs()) {   // 팝아웃 창 포함
      doc.querySelectorAll(".tn-rolling").forEach((el) => el.classList.remove("tn-rolling"));
      doc.querySelectorAll(".tnc-tg").forEach((tg) => {
        tg.style.removeProperty("--tnc-col-min");
        delete tg.dataset.tnRolling;
        const layer = tg.querySelector(".tnc-allday-layer");
        if (layer) { layer.style.removeProperty("background-image"); delete layer.dataset.tnWk; }
      });
    }
  }

  fallback(tg) {
    tg.classList.remove("tn-rolling");
    tg.closest(".advanced-calendar-view")?.classList.remove("tn-rolling");
    tg.style.removeProperty("--tnc-col-min");
    delete tg.dataset.tnRolling;
    if (!this.warned.has(tg)) {
      this.warned.add(tg);
      console.warn("[tasknotes-rolling-week] TaskNotes calendar not found — leaving the default view");
    }
  }

  docs() {
    const set = new Set([document]);
    this.app.workspace.iterateAllLeaves((leaf) => {
      const d = leaf.view && leaf.view.containerEl && leaf.view.containerEl.ownerDocument;
      if (d) set.add(d);
    });
    return [...set];
  }

  scan() {
    if (this.busy) return;
    for (const doc of this.docs()) {
      // 각 문서에서 한 번만 감시하고, 플러그인 해제 시 감시도 해제한다.
      if (!this.toolbarDocs.has(doc)) {
        this.registerDomEvent(doc, "click", (evt) => this.onToolbar(evt), { capture: true });
        this.toolbarDocs.add(doc);
      }
      doc.querySelectorAll(".advanced-calendar-view").forEach((root) => {
        const tg = root.querySelector(".tnc-tg");
        if (tg) this.paintWeekends(tg);
        const n = tg ? parseInt(tg.style.getPropertyValue("--tnc-ncols"), 10) : 0;
        if (!(n >= MIN_COLS)) {
          // 같은 창에서 다른 보기(이번주 할 일 등)로 바뀌면 흔적을 지운다
          root.classList.remove("tn-rolling");
          if (tg && tg.dataset.tnRolling) { tg.style.removeProperty("--tnc-col-min"); delete tg.dataset.tnRolling; }
          return;
        }
        this.attach(tg, n);
      });
    }
  }

  // 주말·오늘 세로 칸: 종일 칸 레이어에 머리글 위치대로 띠를 칠한다 (오늘이 주말이면 오늘 색)
  paintWeekends(tg) {
    const layer = tg.querySelector(".tnc-allday-layer");
    if (!layer) return;
    const base = layer.getBoundingClientRect();
    if (!(base.width > 0)) return;
    const cells = [];
    tg.querySelectorAll(".tnc-tg-head .tnc-dh:is(.is-weekend, .is-today)").forEach((dh) => {
      const r = dh.getBoundingClientRect();
      cells.push({ left: r.left, right: r.right, today: dh.classList.contains("is-today") });
    });
    const key = bandStops(cells, base.left);
    if (layer.dataset.tnWk === key) return;
    layer.dataset.tnWk = key;
    if (key) layer.style.setProperty("background-image", `linear-gradient(to right, ${key})`);
    else layer.style.removeProperty("background-image");
  }

  attach(tg, n) {
    const view = this.findView(tg);
    if (!view) { this.fallback(tg); return; }
    const sc = tg.querySelector(":scope > .tnc-tg-scroll");
    if (!sc) return;
    const root = tg.closest(".advanced-calendar-view");
    root && root.classList.add("tn-rolling");
    this.fit(tg, sc);
    tg.dataset.tnRolling = "1";

    if (!this.initialized.has(view.calendar)) {
      // 처음: 오늘이 보이는 7칸의 가운데(4번째)에 오게
      this.initialized.add(view.calendar);
      this.shiftTo(view, anchorForToday(new Date(), WANT), true);
      return;
    }
    if (n < WANT && !this.widenTried.has(tg)) {
      // TaskNotes가 설정값(14)으로 되돌렸으면 다시 21로 — 보이는 첫날은 유지.
      // 같은 격자에서는 한 번만 시도한다(넓히기가 먹히지 않을 때 0.4초마다 되풀이하지 않게)
      this.widenTried.add(tg);
      const first = this.firstVisible(view, sc, n);
      this.shiftTo(view, stepAnchor(first, -centerOf(WANT)), true);
      return;
    }
    if (this.attached.has(tg)) return;
    this.attached.add(tg);
    sc.scrollLeft = centerOf(n) * this.colW(sc);

    const onEnd = () => this.recenter(tg, sc, view, n);
    let t = null;
    if ("onscrollend" in sc) sc.addEventListener("scrollend", onEnd);
    else sc.addEventListener("scroll", () => { clearTimeout(t); t = setTimeout(onEnd, 160); });
  }

  colW(sc) { return sc.clientWidth / SHOW; }

  fit(tg, sc) {
    const w = this.colW(sc);
    if (!(w > 0)) return;
    const want = `${w}px`;
    if (tg.style.getPropertyValue("--tnc-col-min") !== want) tg.style.setProperty("--tnc-col-min", want);
  }

  firstVisible(view, sc, n) {
    const i = Math.round(sc.scrollLeft / this.colW(sc));
    return stepAnchor(view.calendar.getDate(), i);
  }

  recenter(tg, sc, view, n) {
    if (this.busy || !tg.isConnected) return;
    if (!this.findView(tg)) { this.fallback(tg); return; }
    if (!tg.dataset.tnRolling) return;
    const i = Math.round(sc.scrollLeft / this.colW(sc));
    const shift = i - centerOf(n);
    if (shift === 0) return;
    this.shiftTo(view, stepAnchor(view.calendar.getDate(), shift), false);
  }

  shiftTo(view, date, widen) {
    this.busy = true;
    try {
      if (widen) view.calendar.setOptions({ dayCount: WANT });
      view.calendar.gotoDate(date);
    } catch (e) {
      console.warn("[tasknotes-rolling-week] failed to move the calendar date", e);
    }
    // 시간표가 다시 만들어진다 → 새 스크롤 칸을 찾아 가운데로
    const place = () => {
      const tg = view.calendarEl && view.calendarEl.querySelector(".tnc-tg");
      const sc = tg && tg.querySelector(":scope > .tnc-tg-scroll");
      if (sc) {
        this.fit(tg, sc);
        const n = parseInt(tg.style.getPropertyValue("--tnc-ncols"), 10) || WANT;
        sc.scrollLeft = centerOf(n) * this.colW(sc);
      }
      return tg;
    };
    place();
    requestAnimationFrame(() => {
      place();
      this.busy = false;
      this.scan();
    });
  }

  // TaskNotes Bases 캘린더 뷰 인스턴스 찾기 — 내부 구조에 기대는 유일한 곳.
  // Obsidian 구성요소 트리(_children)를 따라 내려간다: bases 창 → … → tasknotesCalendar 뷰
  findView(tg) {
    let found = null;
    const walk = (c, d) => {
      if (found || !c || d > 6) return;
      if (c.type === "tasknotesCalendar" && c.calendar
          && ["setOptions", "gotoDate", "getDate"].every((name) => typeof c.calendar[name] === "function")
          && c.calendarEl && c.calendarEl.contains(tg)) { found = c; return; }
      const kids = c._children;
      if (Array.isArray(kids)) for (const k of kids) walk(k, d + 1);
    };
    this.app.workspace.iterateAllLeaves((leaf) => {
      const v = leaf.view;
      if (!found && v && v.containerEl && v.containerEl.contains(tg)) walk(v, 0);
    });
    return found;
  }
};

module.exports.helpers = { centerOf, anchorForToday, stepAnchor, bandStops };
