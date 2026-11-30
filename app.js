const STORAGE_KEY = "studysprint_items_v2";
const THEME_KEY = "studysprint_theme";

const form = document.getElementById("sprintForm");
const subjectInput = document.getElementById("subjectInput");
const minutesInput = document.getElementById("minutesInput");
const noteInput = document.getElementById("noteInput");
const sprintList = document.getElementById("sprintList");
const totalSessionsEl = document.getElementById("totalSessions");
const totalMinutesEl = document.getElementById("totalMinutes");
const streakCountEl = document.getElementById("streakCount");
const weekMinutesEl = document.getElementById("weekMinutes");
const searchInput = document.getElementById("searchInput");
const periodFilter = document.getElementById("periodFilter");
const activityChart = document.getElementById("activityChart");
const exportButton = document.getElementById("exportButton");
const themeToggle = document.getElementById("themeToggle");

const timerDisplay = document.getElementById("timerDisplay");
const timerToggle = document.getElementById("timerToggle");
const timerReset = document.getElementById("timerReset");
const timerLabel = document.getElementById("timerLabel");
const timerStatus = document.getElementById("timerStatus");

let timerSeconds = 25 * 60;
let timerInterval = null;
let timerRunning = false;

function loadItems() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (Array.isArray(saved)) return saved;
  } catch (error) {
    console.error("Could not load saved sprints.", error);
  }
  return [];
}

function saveItems(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function getDayKey(dateString) {
  return new Date(`${dateString}T12:00:00`).toISOString().slice(0, 10);
}

function calculateStreak(items) {
  const activeDays = new Set(items.map((item) => getDayKey(item.date)));
  let streak = 0;
  const cursor = new Date();

  while (activeDays.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function isInPeriod(item, period) {
  if (period === "all") return true;
  const today = new Date();
  const itemDate = new Date(`${item.date}T12:00:00`);

  if (period === "today") {
    return item.date === today.toISOString().slice(0, 10);
  }

  const start = new Date(today);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return itemDate >= start && itemDate <= today;
}

function renderChart(items) {
  activityChart.innerHTML = "";
  const today = new Date();
  const values = [];

  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(today);
    date.setDate(today.getDate() - offset);
    const key = date.toISOString().slice(0, 10);
    const total = items
      .filter((item) => item.date === key)
      .reduce((sum, item) => sum + (Number(item.minutes) || 0), 0);
    values.push({ key, total, label: date.toLocaleDateString(undefined, { weekday: "short" }) });
  }

  const max = Math.max(...values.map((value) => value.total), 60);
  values.forEach((value) => {
    const column = document.createElement("div");
    column.className = "chart-column";

    const valueLabel = document.createElement("span");
    valueLabel.textContent = value.total ? `${value.total}m` : "";

    const bar = document.createElement("div");
    bar.className = "chart-bar";
    bar.style.height = `${Math.max(3, (value.total / max) * 125)}px`;
    bar.title = `${value.label}: ${value.total} minutes`;

    const label = document.createElement("span");
    label.textContent = value.label;
    column.append(valueLabel, bar, label);
    activityChart.appendChild(column);
  });
}

function render() {
  const items = loadItems();
  const query = searchInput.value.trim().toLowerCase();
  const filtered = items
    .filter((item) => isInPeriod(item, periodFilter.value))
    .filter((item) =>
      `${item.subject} ${item.note}`.toLowerCase().includes(query)
    )
    .slice()
    .reverse();

  sprintList.innerHTML = "";
  filtered.forEach((item) => {
    const li = document.createElement("li");
    li.className = "sprint-item";

    const info = document.createElement("div");
    info.className = "sprint-item-info";
    const subject = document.createElement("strong");
    subject.textContent = item.subject;
    const meta = document.createElement("div");
    meta.className = "sprint-meta";
    meta.textContent = `${item.note} · ${item.date}`;
    info.append(subject, meta);

    const actions = document.createElement("div");
    actions.className = "sprint-actions";
    const duration = document.createElement("strong");
    duration.textContent = `${item.minutes} min`;
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-button";
    deleteButton.textContent = "Delete";
    deleteButton.setAttribute("aria-label", `Delete ${item.subject} sprint`);
    deleteButton.addEventListener("click", () => {
      saveItems(loadItems().filter((saved) => saved.id !== item.id));
      render();
    });
    actions.append(duration, deleteButton);
    li.append(info, actions);
    sprintList.appendChild(li);
  });

  if (!filtered.length) {
    const empty = document.createElement("li");
    empty.className = "empty-state";
    empty.textContent = "No sprints match this view.";
    sprintList.appendChild(empty);
  }

  const minutesSum = items.reduce((sum, item) => sum + (Number(item.minutes) || 0), 0);
  const today = new Date().toISOString().slice(0, 10);
  const startOfWeek = new Date();
  startOfWeek.setDate(startOfWeek.getDate() - ((startOfWeek.getDay() + 6) % 7));
  startOfWeek.setHours(0, 0, 0, 0);
  const weekMinutes = items
    .filter((item) => new Date(`${item.date}T12:00:00`) >= startOfWeek)
    .reduce((sum, item) => sum + (Number(item.minutes) || 0), 0);

  totalSessionsEl.textContent = String(items.length);
  totalMinutesEl.textContent = String(minutesSum);
  streakCountEl.textContent = `${calculateStreak(items)} days`;
  weekMinutesEl.textContent = `${weekMinutes} min`;
  renderChart(items);

  if (items.some((item) => item.date === today)) {
    timerLabel.textContent = "Today’s progress is on track";
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const subject = subjectInput.value.trim();
  const minutes = Number(minutesInput.value);
  const note = noteInput.value.trim();
  if (!subject || !note || minutes < 1) return;

  const items = loadItems();
  items.push({
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    subject,
    minutes,
    note,
    date: new Date().toISOString().slice(0, 10),
  });

  saveItems(items);
  render();
  form.reset();
  minutesInput.value = "25";
  subjectInput.focus();
});

searchInput.addEventListener("input", render);
periodFilter.addEventListener("change", render);

exportButton.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(loadItems(), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "study-sprints.json";
  link.click();
  URL.revokeObjectURL(url);
});

function updateTimer() {
  const minutes = Math.floor(timerSeconds / 60);
  const seconds = timerSeconds % 60;
  timerDisplay.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  document.title = timerRunning
    ? `${timerDisplay.textContent} - StudySprint`
    : "StudySprint Tracker";
}

timerToggle.addEventListener("click", () => {
  timerRunning = !timerRunning;
  timerToggle.textContent = timerRunning ? "Pause" : "Resume";
  timerStatus.textContent = timerRunning ? "Focusing" : "Paused";
  timerStatus.classList.toggle("running", timerRunning);
  timerLabel.textContent = timerRunning ? "Focus session in progress" : "Session paused";

  if (timerRunning) {
    timerInterval = window.setInterval(() => {
      timerSeconds -= 1;
      if (timerSeconds <= 0) {
        window.clearInterval(timerInterval);
        timerRunning = false;
        timerSeconds = 25 * 60;
        timerToggle.textContent = "Start";
        timerStatus.textContent = "Complete";
        timerStatus.classList.remove("running");
        timerLabel.textContent = "Sprint complete";
      }
      updateTimer();
    }, 1000);
  } else {
    window.clearInterval(timerInterval);
  }
  updateTimer();
});

timerReset.addEventListener("click", () => {
  window.clearInterval(timerInterval);
  timerRunning = false;
  timerSeconds = 25 * 60;
  timerToggle.textContent = "Start";
  timerStatus.textContent = "Ready";
  timerStatus.classList.remove("running");
  timerLabel.textContent = "Ready to focus";
  updateTimer();
});

themeToggle.addEventListener("click", () => {
  const nextTheme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  document.documentElement.dataset.theme = nextTheme;
  localStorage.setItem(THEME_KEY, nextTheme);
});

const savedTheme = localStorage.getItem(THEME_KEY);
if (savedTheme) document.documentElement.dataset.theme = savedTheme;

updateTimer();
render();
