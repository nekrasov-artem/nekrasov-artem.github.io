"use strict";

const page = document.documentElement;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const activeAnimations = new Map();
const motionKey = "didenok-offer-reduced-motion";
const money = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 0,
});
function setPressed(buttons, active) {
  buttons.forEach((button) => button.setAttribute("aria-pressed", String(button === active)));
}

function enter(element, { delay = 0, duration = 190, offset = 0, opacity = 0.74 } = {}) {
  if (reduceMotion.matches || page.dataset.motion === "reduce" || !element.animate) return;
  activeAnimations.get(element)?.cancel();
  const animation = element.animate(
    [{ opacity, transform: `translateY(${offset}px)` }, { opacity: 1, transform: "translateY(0)" }],
    { duration, delay, easing: "cubic-bezier(.15,.7,.25,1)", fill: "backwards" },
  );
  activeAnimations.set(element, animation);
  function release() {
    if (activeAnimations.get(element) === animation) activeAnimations.delete(element);
  }
  animation.finished.then(release, release);
}

function setupMotion() {
  const control = document.querySelector("#motion-control");
  let disabled = false;
  try { disabled = localStorage.getItem(motionKey) === "true"; } catch { /* Optional preference. */ }

  function apply() {
    const reduced = disabled || reduceMotion.matches;
    page.dataset.motion = reduced ? "reduce" : "full";
    control.setAttribute("aria-pressed", String(reduced));
    control.disabled = reduceMotion.matches;
    control.textContent = reduceMotion.matches ? "Движение уменьшено системой" : "Уменьшить движение";
    if (reduced) activeAnimations.forEach((animation) => animation.cancel());
  }

  control.addEventListener("click", () => {
    disabled = !disabled;
    try { localStorage.setItem(motionKey, String(disabled)); } catch { /* Keep it for this visit. */ }
    apply();
  });
  reduceMotion.addEventListener("change", apply);
  apply();
}

function setupLaunch() {
  const board = document.querySelector(".board");
  const initialReserve = Number(board.dataset.reserve);
  const outcomes = new Map(
    Array.from(board.querySelectorAll("[data-outcome]"), (element) => [element.dataset.outcome, element]),
  );
  const choices = board.querySelectorAll("[data-choice]");
  const views = board.querySelectorAll("[data-view]");
  const before = board.querySelector("[data-view=before]");
  const after = board.querySelector("[data-view=after]");
  const slot = board.querySelector("#kpi-slot");
  const reserve = board.querySelector("#kpi-reserve");
  const owner = board.querySelector("#kpi-owner");
  const live = board.querySelector("#launch-live");
  const comparison = board.querySelector("#comparison");
  const compareButton = board.querySelector("#toggle-compare");
  let selected = null;

  function show(key, animate = true) {
    const outcome = outcomes.get(key);
    outcomes.forEach((element) => { element.hidden = element !== outcome; });
    const data = outcome.dataset;
    const remaining = initialReserve - Number(data.spend);
    [[slot, data.slot], [reserve, money.format(remaining)], [owner, data.owner]].forEach(([element, value]) => {
      if (element.textContent === value) return;
      element.textContent = value;
      if (animate) enter(element, { duration: 210, offset: 5 });
    });
    setPressed(views, key === "before" ? before : after);
    if (animate) {
      outcome.querySelectorAll(".timeline li").forEach((item, index) => {
        enter(item, { offset: 10, delay: index * 45, duration: 250, opacity: 0.5 });
      });
      const note = outcome.querySelector(".client-note");
      if (note) enter(note, { delay: 95, offset: 7, duration: 250 });
      const title = outcome.querySelector("h3").textContent;
      live.textContent = `${title}. Выход — ${data.slot}. Доступный резерв — ${money.format(remaining)}.`;
    }
  }

  choices.forEach((button) => {
    button.addEventListener("click", () => {
      selected = button.dataset.choice;
      setPressed(choices, button);
      after.disabled = false;
      show(selected);
    });
  });
  before.addEventListener("click", () => show("before"));
  after.addEventListener("click", () => { if (selected) show(selected); });

  board.querySelector("#reset-launch").addEventListener("click", () => {
    selected = null;
    setPressed(choices, null);
    after.disabled = true;
    show("before");
  });

  const compareHeading = document.createElement("h3");
  compareHeading.textContent = "Слот, резерв и риск";
  comparison.append(compareHeading);
  choices.forEach((button) => {
    const outcome = outcomes.get(button.dataset.choice);
    const row = document.createElement("div");
    row.className = "compare-row";
    const title = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = button.textContent.replace(/^\s*\d+\s*/, "").trim();
    const risk = document.createElement("span");
    risk.textContent = outcome.dataset.risk;
    title.append(name, risk);
    const fields = [
      ["Выход", outcome.dataset.slot],
      ["Резерв", money.format(initialReserve - Number(outcome.dataset.spend))],
    ];
    row.append(title);
    fields.forEach(([label, value]) => {
      const field = document.createElement("div");
      const caption = document.createElement("span");
      caption.textContent = label;
      field.append(caption, value);
      row.append(field);
    });
    comparison.append(row);
  });

  compareButton.addEventListener("click", () => {
    comparison.hidden = !comparison.hidden;
    compareButton.setAttribute("aria-expanded", String(!comparison.hidden));
    compareButton.textContent = comparison.hidden ? "Сравнить решения" : "Скрыть сравнение";
    if (!comparison.hidden) enter(comparison, { offset: 5 });
  });
  show("before", false);
}

function setupSwitch(buttonSelector, panelSelector, buttonKey, panelKey, onSelect) {
  const buttons = document.querySelectorAll(buttonSelector);
  const panels = Array.from(document.querySelectorAll(panelSelector));
  function show(button, announce) {
    const active = panels.find((panel) => panel.dataset[panelKey] === button.dataset[buttonKey]);
    panels.forEach((panel) => { panel.hidden = panel !== active; });
    setPressed(buttons, button);
    if (announce) {
      enter(active);
      if (onSelect) onSelect(active);
    }
  }
  buttons.forEach((button) => button.addEventListener("click", () => show(button, true)));
  show(Array.from(buttons).find((button) => button.getAttribute("aria-pressed") === "true") ?? buttons[0], false);
}

function setupMedia() {
  const budgetChart = document.querySelector(".budget-chart");
  const budgetRows = budgetChart.querySelectorAll("[data-budget]");

  function highlightBudget(plan) {
    budgetChart.dataset.selected = plan;
    budgetRows.forEach((row) => row.classList.toggle("is-current", row.dataset.budget === plan));
  }

  setupSwitch("[data-plan-select]", "[data-plan]", "planSelect", "plan", (active) => {
    highlightBudget(active.dataset.plan);
    document.querySelector("#plan-live").textContent = `Показан план «${active.querySelector("h3").textContent}» на 600 000 рублей.`;
  });
  highlightBudget(document.querySelector("[data-plan-select][aria-pressed=true]").dataset.planSelect);
  document.querySelectorAll("[data-open-plan]").forEach((link) => {
    const target = Array.from(document.querySelectorAll("[data-plan-select]"))
      .find((button) => button.dataset.planSelect === link.dataset.openPlan);
    link.addEventListener("click", (event) => {
      if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) target.click();
    });
  });
  document.querySelectorAll(".plan-panel").forEach((panel) => {
    const placements = panel.querySelector(".placements");
    const byDay = new Map(Array.from(placements.querySelectorAll("details"), (item) => [Number(item.dataset.day), item]));
    const calendar = document.createElement("div");
    calendar.className = "flight-calendar";
    calendar.setAttribute("role", "group");
    calendar.setAttribute("aria-label", "Календарь размещений и открытого урока");
    for (let day = 7; day >= 0; day -= 1) {
      const placement = byDay.get(day);
      const cell = document.createElement(placement ? "button" : "div");
      const date = document.createElement("small");
      date.textContent = day === 0 ? "День 0" : `День −${day}`;
      cell.append(date);
      if (placement) {
        const summary = placement.querySelector("summary");
        cell.type = "button";
        cell.append(summary.querySelector("strong").textContent);
        cell.addEventListener("click", () => {
          placement.open = true;
          summary.focus();
        });
      } else if (day === 0) {
        cell.className = "calendar-event";
        cell.append("Открытый урок");
      } else {
        cell.className = "calendar-empty";
        cell.append("—");
      }
      calendar.append(cell);
    }
    placements.before(calendar);
  });
}

function setupEditorial() {
  setupSwitch("[data-episode-select]", "[data-episode]", "episodeSelect", "episode");
  document.querySelectorAll(".episode").forEach((episode) => {
    const votes = episode.querySelectorAll("[data-vote]");
    const flows = episode.querySelectorAll("[data-flow]");
    const replies = episode.querySelectorAll("[data-reply]");
    const answer = episode.querySelector(".editorial-answer");
    const status = document.createElement("p");
    status.className = "sr-only";
    status.setAttribute("role", "status");
    answer.after(status);
    votes.forEach((button) => {
      button.addEventListener("click", () => {
        setPressed(votes, button);
        flows.forEach((flow) => { flow.classList.toggle("is-picked", flow.dataset.flow === button.dataset.vote); });
        replies.forEach((reply) => { reply.classList.toggle("picked", reply.dataset.reply === button.dataset.vote); });
        answer.open = true;
        enter(answer.querySelector(".picked"));
        status.textContent = `${button.textContent}. Разбор открыт ниже.`;
      });
    });
  });
}

function setupAuto() {
  const showroom = document.querySelector("#showroom");
  const cars = showroom.querySelectorAll("[data-car]");
  const showHistory = showroom.querySelector("#car-result");
  const historyCards = showHistory.querySelector(".car-history");
  const stacked = matchMedia("(max-width: 740px)");
  const response = showroom.querySelector("#car-response");
  const live = showroom.querySelector("#car-live");
  const historyNotes = {
    a: "Авто А. Экономия — 260 000 ₽. До осмотра я бы запросил документы о замене фары и бампера.",
    b: "Авто Б. Я бы позвонил первым по этому объявлению и уточнил, где проводили ТО в 2024 году.",
  };
  showHistory.open = false;

  function orderReports() {
    const first = stacked.matches && showroom.dataset.car === "b" ? "b" : "a";
    const card = historyCards.querySelector(`#history-${first}`);
    if (historyCards.firstElementChild !== card) historyCards.prepend(card);
  }

  stacked.addEventListener("change", orderReports);
  cars.forEach((button) => {
    button.addEventListener("click", () => {
      showroom.dataset.car = button.dataset.car;
      setPressed(cars, button);
      response.textContent = historyNotes[button.dataset.car];
      response.hidden = false;
      live.textContent = `${response.textContent} Открыты оба отчёта.`;
      showHistory.open = true;
      orderReports();
      enter(response, { offset: 7, duration: 230 });
      enter(showHistory.querySelector(`#history-${button.dataset.car}`), { offset: 10, delay: 60, duration: 300 });
    });
  });
}

function setupBackstage() {
  const player = document.querySelector("#backstage-player");
  if (!player.showModal) return;
  const video = player.querySelector("#backstage-video");
  const title = player.querySelector("#backstage-title");
  const description = player.querySelector("#backstage-description");
  const status = player.querySelector("#backstage-status");
  const download = player.querySelector("#backstage-download");
  const mediaRoot = new URL("../../", document.baseURI);
  const clips = new Map((window.PORTFOLIO_VIDEOS?.production?.videos ?? []).map((clip) => [clip.id, clip]));
  let trigger = null;

  function showStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  document.querySelectorAll("[data-backstage]").forEach((link) => {
    link.addEventListener("click", async (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      trigger = link;
      const clip = clips.get(link.dataset.backstage);
      const source = clip?.sources.find((item) => video.canPlayType(item.type))?.src;
      title.textContent = clip?.title ?? "Бэкстейдж съёмки";
      description.textContent = clip?.description ?? "Кадры со съёмочной площадки.";
      download.href = link.href;
      video.poster = link.querySelector("img").src;
      video.src = source ? new URL(source, mediaRoot).href : link.href;
      showStatus("");
      player.showModal();
      try {
        await video.play();
      } catch (error) {
        if (!player.open || trigger !== link || error.name === "AbortError") return;
        if (error.name === "NotAllowedError") showStatus("Нажмите кнопку воспроизведения в плеере.");
        else showStatus("Браузер не смог открыть ролик. Его можно скачать по ссылке ниже.");
      }
    });
  });

  video.addEventListener("playing", () => showStatus(""));
  video.addEventListener("error", () => {
    if (player.open && video.error) showStatus("Браузер не смог открыть ролик. Его можно скачать по ссылке ниже.");
  });
  player.addEventListener("close", () => {
    video.pause();
    video.removeAttribute("src");
    video.load();
    showStatus("");
    trigger?.focus({ preventScroll: true });
    trigger = null;
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) video.pause(); });
}

async function writeClipboard(value) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return;
    } catch {
      // A local file or a restrictive browser may require the selection fallback.
    }
  }
  const previous = document.activeElement;
  const field = document.createElement("textarea");
  field.className = "sr-only";
  field.value = value;
  document.body.append(field);
  field.focus({ preventScroll: true });
  field.select();
  const copied = document.execCommand("copy");
  field.remove();
  previous?.focus({ preventScroll: true });
  if (!copied) throw new Error("Clipboard unavailable");
}

function copyText(source) {
  if (source.tagName === "P") return source.textContent.trim();
  return [...source.querySelectorAll("h3, p, li")]
    .filter((element) => !element.classList.contains("sr-only"))
    .map((element) => element.textContent.trim())
    .join("\n\n");
}

function setupCopy() {
  const feedback = document.querySelector("#copy-live");
  const timers = new WeakMap();
  document.querySelectorAll("[data-copy]").forEach((button) => {
    const label = button.textContent;
    button.addEventListener("click", async () => {
      const source = document.getElementById(button.dataset.copy);
      try {
        await writeClipboard(copyText(source));
        button.textContent = "Скопировано";
        button.dataset.copied = "";
        enter(button);
        feedback.textContent = `${label}. Текст скопирован.`;
      } catch {
        button.textContent = "Выделите текст вручную";
        feedback.textContent = "Буфер обмена недоступен. Выделите текст и скопируйте вручную.";
        const container = source.closest("details");
        if (container) container.open = true;
        source.querySelectorAll("details").forEach((details) => { details.open = true; });
      }
      clearTimeout(timers.get(button));
      timers.set(button, setTimeout(() => {
        button.textContent = label;
        delete button.dataset.copied;
      }, 2500));
    });
  });
}

setupMotion();
setupLaunch();
setupMedia();
setupEditorial();
setupAuto();
setupBackstage();
setupCopy();
page.classList.add("has-js");
