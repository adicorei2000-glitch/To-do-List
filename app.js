"use strict";

const STORAGE_KEY = "vazifalarim.tasks.v1";
const REMINDER_KEY = "vazifalarim.reminders.v1";
const PRIORITIES = new Set(["high", "medium", "low"]);
const REPEATS = new Set(["none", "daily", "weekly"]);

const taskForm = document.querySelector("#taskForm");
const taskInput = document.querySelector("#taskInput");
const dueDateInput = document.querySelector("#dueDateInput");
const priorityInput = document.querySelector("#priorityInput");
const categoryInput = document.querySelector("#categoryInput");
const repeatInput = document.querySelector("#repeatInput");
const taskList = document.querySelector("#taskList");
const emptyState = document.querySelector("#emptyState");
const emptyTitle = document.querySelector("#emptyTitle");
const emptyCopy = document.querySelector("#emptyCopy");
const remainingCount = document.querySelector("#remainingCount");
const todayCount = document.querySelector("#todayCount");
const overdueCount = document.querySelector("#overdueCount");
const progressFill = document.querySelector("#progressFill");
const progressLabel = document.querySelector("#progressLabel");
const progressTrack = document.querySelector("#progressTrack");
const clearCompletedButton = document.querySelector("#clearCompleted");
const storageNote = document.querySelector("#storageNote");
const filterButtons = [...document.querySelectorAll("[data-filter]")];
const searchInput = document.querySelector("#searchInput");
const categoryFilter = document.querySelector("#categoryFilter");
const sortSelect = document.querySelector("#sortSelect");
const listViewButton = document.querySelector("#listViewButton");
const calendarViewButton = document.querySelector("#calendarViewButton");
const calendarPanel = document.querySelector("#calendarPanel");
const calendarMonthLabel = document.querySelector("#calendarMonth");
const calendarDays = document.querySelector("#calendarDays");
const dateFilterRow = document.querySelector("#dateFilterRow");
const selectedDateLabel = document.querySelector("#selectedDateLabel");
const exportButton = document.querySelector("#exportBackup");
const importInput = document.querySelector("#importBackup");
const notificationsButton = document.querySelector("#enableNotifications");

let filter = "all";
let view = "list";
let editingId = null;
let selectedDate = "";
let calendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let tasks = readTasks();
let sentReminders = readSentReminders();

function dateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateFromKey(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || "")) return null;
  const [year, month, day] = value.split("-").map(Number);
  const result = new Date(year, month - 1, day);
  return dateKey(result) === value ? result : null;
}

function isValidDateKey(value) {
  return !value || dateFromKey(value) !== null;
}

function normalizeTask(task) {
  if (!task || typeof task.id !== "string" || typeof task.text !== "string" || typeof task.completed !== "boolean") {
    return null;
  }
  const text = task.text.trim().slice(0, 120);
  if (!text) return null;
  return {
    id: task.id,
    text,
    completed: task.completed,
    dueDate: isValidDateKey(task.dueDate) ? (task.dueDate || "") : "",
    priority: PRIORITIES.has(task.priority) ? task.priority : "medium",
    category: typeof task.category === "string" && task.category.trim()
      ? task.category.trim().slice(0, 30)
      : "Umumiy",
    repeat: REPEATS.has(task.repeat) ? task.repeat : "none",
    createdAt: Number.isFinite(task.createdAt) ? task.createdAt : Date.now(),
    nextId: typeof task.nextId === "string" ? task.nextId : ""
  };
}

function readTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(saved)) return [];
    return saved.map(normalizeTask).filter(Boolean);
  } catch {
    return [];
  }
}

function readSentReminders() {
  try {
    const saved = JSON.parse(localStorage.getItem(REMINDER_KEY) || "{}");
    return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
  } catch {
    return {};
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    storageNote.textContent = "Vazifalar shu brauzerda saqlanadi.";
  } catch {
    storageNote.textContent = "Brauzer saqlashga ruxsat bermadi. Vazifalar vaqtincha ko‘rinadi.";
  }
}

function saveSentReminders() {
  try {
    localStorage.setItem(REMINDER_KEY, JSON.stringify(sentReminders));
  } catch {
    // Reminders can still work for this open page if storage is unavailable.
  }
}

function makeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return String(Date.now()) + "-" + Math.random().toString(16).slice(2);
}

function priorityRank(priority) {
  return priority === "high" ? 0 : priority === "medium" ? 1 : 2;
}

function sortedTasks(source) {
  const result = [...source];
  if (sortSelect.value === "priority") {
    return result.sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority) || a.createdAt - b.createdAt);
  }
  if (sortSelect.value === "newest") {
    return result.sort((a, b) => b.createdAt - a.createdAt);
  }
  return result.sort((a, b) => {
    if (!a.dueDate && !b.dueDate) return b.createdAt - a.createdAt;
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate.localeCompare(b.dueDate) || priorityRank(a.priority) - priorityRank(b.priority);
  });
}

function visibleTasks() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  let result = tasks;
  if (filter === "active") result = result.filter((task) => !task.completed);
  if (filter === "completed") result = result.filter((task) => task.completed);
  if (categoryFilter.value !== "all") result = result.filter((task) => task.category === categoryFilter.value);
  if (selectedDate) result = result.filter((task) => task.dueDate === selectedDate);
  if (query) result = result.filter((task) => `${task.text} ${task.category}`.toLocaleLowerCase().includes(query));
  return sortedTasks(result);
}

function makeButton(label, className, dataName, id) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.setAttribute("aria-label", label);
  button.dataset[dataName] = id;
  return button;
}

function formattedDate(value, options = { day: "numeric", month: "short" }) {
  const date = dateFromKey(value);
  return date ? new Intl.DateTimeFormat("uz-UZ", options).format(date) : "";
}

function addBadge(parent, text, className = "") {
  const badge = document.createElement("span");
  badge.className = "task-badge" + (className ? ` ${className}` : "");
  badge.textContent = text;
  parent.append(badge);
}

function makeTaskRow(task) {
  const item = document.createElement("li");
  item.className = "task-item" + (task.completed ? " is-completed" : "");

  if (editingId === task.id) {
    const editForm = document.createElement("form");
    editForm.className = "edit-form";
    const editInput = document.createElement("input");
    editInput.type = "text";
    editInput.maxLength = 120;
    editInput.required = true;
    editInput.value = task.text;
    editInput.setAttribute("aria-label", "Vazifa matnini tahrirlash");
    const saveButton = document.createElement("button");
    saveButton.type = "submit";
    saveButton.className = "save-edit-button";
    saveButton.textContent = "Saqlash";
    const cancelButton = makeButton("Bekor qilish", "cancel-edit-button", "cancelEditId", task.id);
    editForm.append(editInput, saveButton, cancelButton);
    editForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const updatedText = editInput.value.trim();
      if (!updatedText) return editInput.focus();
      tasks = tasks.map((entry) => entry.id === task.id ? { ...entry, text: updatedText } : entry);
      editingId = null;
      saveTasks();
      render();
    });
    item.append(editForm);
    requestAnimationFrame(() => { editInput.focus(); editInput.select(); });
    return item;
  }

  const label = document.createElement("label");
  label.className = "task-main";
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = task.completed;
  checkbox.dataset.completeId = task.id;
  checkbox.setAttribute("aria-label", "Bajarildi: " + task.text);
  const checkmark = document.createElement("span");
  checkmark.className = "checkmark";
  checkmark.setAttribute("aria-hidden", "true");

  const content = document.createElement("span");
  content.className = "task-content";
  const title = document.createElement("span");
  title.className = "task-title";
  title.textContent = task.text;
  content.append(title);
  const badges = document.createElement("span");
  badges.className = "task-badges";
  const priorityNames = { high: "Muhim", medium: "O‘rtacha", low: "Past" };
  addBadge(badges, priorityNames[task.priority], `priority-${task.priority}`);
  if (task.category) addBadge(badges, task.category);
  if (task.dueDate) {
    const today = dateKey();
    const dueClass = !task.completed && task.dueDate < today ? "due-overdue"
      : task.dueDate === today ? "due-today" : "due-future";
    const duePrefix = dueClass === "due-overdue" ? "Kechikdi · " : dueClass === "due-today" ? "Bugun · " : "Muddat · ";
    addBadge(badges, duePrefix + formattedDate(task.dueDate), dueClass);
  }
  if (task.repeat !== "none") addBadge(badges, task.repeat === "daily" ? "Har kuni ↻" : "Har hafta ↻");
  content.append(badges);
  label.append(checkbox, checkmark, content);

  const controls = document.createElement("div");
  controls.className = "task-controls";
  controls.append(
    makeButton("Tahrirlash", "edit-button", "editId", task.id),
    makeButton("O‘chirish", "delete-button", "deleteId", task.id)
  );
  item.append(label, controls);
  return item;
}

function updateCategoryFilter() {
  const selected = categoryFilter.value;
  const categories = [...new Set(tasks.map((task) => task.category).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "uz"));
  categoryFilter.replaceChildren(new Option("Barcha teglar", "all"));
  categories.forEach((category) => categoryFilter.add(new Option(category, category)));
  categoryFilter.value = categories.includes(selected) ? selected : "all";
}

function updateEmptyState(shownTasks) {
  if (shownTasks.length > 0) return;
  if (selectedDate) {
    emptyTitle.textContent = `${formattedDate(selectedDate, { day: "numeric", month: "long", year: "numeric" })} uchun vazifa yo‘q`;
    emptyCopy.textContent = "Shu sana uchun yangi vazifa qo‘shishingiz mumkin.";
  } else if (searchInput.value.trim()) {
    emptyTitle.textContent = "Mos vazifa topilmadi";
    emptyCopy.textContent = "Qidiruv so‘zini o‘zgartirib ko‘ring.";
  } else if (tasks.length === 0) {
    emptyTitle.textContent = "Hozircha vazifa yo‘q";
    emptyCopy.textContent = "Birinchi vazifangizni yuqoriga yozing.";
  } else if (filter === "active") {
    emptyTitle.textContent = "Barcha vazifalar bajarildi";
    emptyCopy.textContent = "Ajoyib! Yangi vazifa qo‘shishingiz mumkin.";
  } else if (filter === "completed") {
    emptyTitle.textContent = "Bajarilgan vazifa yo‘q";
    emptyCopy.textContent = "Vazifa tugagach, yonidagi doirani belgilang.";
  } else {
    emptyTitle.textContent = "Bu filtrda vazifa yo‘q";
    emptyCopy.textContent = "Teg yoki qidiruvni o‘zgartirib ko‘ring.";
  }
}

function renderCalendar() {
  const year = calendarMonth.getFullYear();
  const month = calendarMonth.getMonth();
  calendarMonthLabel.textContent = new Intl.DateTimeFormat("uz-UZ", { month: "long", year: "numeric" }).format(calendarMonth);
  calendarDays.replaceChildren();
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = Math.ceil((firstDayOffset + daysInMonth) / 7) * 7;
  const today = dateKey();

  for (let index = 0; index < totalCells; index += 1) {
    const dayNumber = index - firstDayOffset + 1;
    const date = new Date(year, month, dayNumber);
    const key = dateKey(date);
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "day-cell";
    if (date.getMonth() !== month) cell.classList.add("is-outside");
    if (key === today) cell.classList.add("is-today");
    if (key === selectedDate) cell.classList.add("is-selected");
    cell.setAttribute("aria-label", `${formattedDate(key, { day: "numeric", month: "long", year: "numeric" })} sanasidagi vazifalar`);

    const number = document.createElement("span");
    number.className = "day-number";
    number.textContent = String(date.getDate());
    cell.append(number);
    const dueTasks = tasks.filter((task) => task.dueDate === key);
    if (dueTasks.length) {
      const count = document.createElement("span");
      count.className = "day-count";
      count.textContent = `${dueTasks.length} ta`;
      cell.append(count);
      const preview = document.createElement("span");
      preview.className = "day-preview";
      preview.textContent = dueTasks[0].text;
      cell.append(preview);
    }
    cell.addEventListener("click", () => {
      selectedDate = key;
      dueDateInput.value = key;
      view = "list";
      render();
    });
    calendarDays.append(cell);
  }
}

function render() {
  const completed = tasks.filter((task) => task.completed).length;
  const remaining = tasks.length - completed;
  const today = dateKey();
  const dueToday = tasks.filter((task) => !task.completed && task.dueDate === today).length;
  const overdue = tasks.filter((task) => !task.completed && task.dueDate && task.dueDate < today).length;
  const progress = tasks.length === 0 ? 0 : Math.round((completed / tasks.length) * 100);

  remainingCount.textContent = remaining + " ta vazifa qoldi";
  todayCount.textContent = String(dueToday);
  overdueCount.textContent = String(overdue);
  progressLabel.textContent = progress + "%";
  progressFill.style.width = progress + "%";
  progressTrack.setAttribute("aria-valuenow", String(progress));
  clearCompletedButton.disabled = completed === 0;

  filterButtons.forEach((button) => {
    const selected = button.dataset.filter === filter;
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  listViewButton.classList.toggle("is-selected", view === "list");
  calendarViewButton.classList.toggle("is-selected", view === "calendar");
  listViewButton.setAttribute("aria-pressed", String(view === "list"));
  calendarViewButton.setAttribute("aria-pressed", String(view === "calendar"));

  updateCategoryFilter();
  const shownTasks = visibleTasks();
  taskList.replaceChildren();
  shownTasks.forEach((task) => taskList.append(makeTaskRow(task)));
  taskList.hidden = view !== "list";
  emptyState.hidden = view !== "list" || shownTasks.length > 0;
  updateEmptyState(shownTasks);
  calendarPanel.hidden = view !== "calendar";
  dateFilterRow.hidden = !selectedDate;
  if (selectedDate) selectedDateLabel.textContent = `Sana: ${formattedDate(selectedDate, { day: "numeric", month: "long", year: "numeric" })}`;
  renderCalendar();
  updateNotificationButton();
}

function nextDueDate(task) {
  const base = task.dueDate ? dateFromKey(task.dueDate) : new Date();
  const start = base && dateKey(base) > dateKey() ? base : new Date();
  const daysToAdd = task.repeat === "weekly" ? 7 : 1;
  start.setDate(start.getDate() + daysToAdd);
  return dateKey(start);
}

function setTaskCompleted(id, completed) {
  const task = tasks.find((entry) => entry.id === id);
  if (!task) return;
  let nextTask = null;
  let nextId = task.nextId;
  if (completed && task.repeat !== "none" && !tasks.some((entry) => entry.id === task.nextId)) {
    nextId = makeId();
    nextTask = {
      id: nextId,
      text: task.text,
      completed: false,
      dueDate: nextDueDate(task),
      priority: task.priority,
      category: task.category,
      repeat: task.repeat,
      createdAt: Date.now(),
      nextId: ""
    };
  }
  tasks = tasks.map((entry) => entry.id === id ? { ...entry, completed, nextId } : entry);
  if (nextTask) tasks.unshift(nextTask);
  saveTasks();
  render();
}

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = taskInput.value.trim();
  if (!text) return;
  tasks.unshift({
    id: makeId(), text, completed: false,
    dueDate: dueDateInput.value,
    priority: priorityInput.value,
    category: categoryInput.value.trim() || "Umumiy",
    repeat: repeatInput.value,
    createdAt: Date.now(), nextId: ""
  });
  taskInput.value = "";
  categoryInput.value = "";
  repeatInput.value = "none";
  filter = "all";
  selectedDate = "";
  saveTasks();
  render();
  taskInput.focus();
});

taskList.addEventListener("change", (event) => {
  const checkbox = event.target.closest("[data-complete-id]");
  if (checkbox) setTaskCompleted(checkbox.dataset.completeId, checkbox.checked);
});

taskList.addEventListener("click", (event) => {
  const deleteButton = event.target.closest("[data-delete-id]");
  if (deleteButton) {
    tasks = tasks.filter((task) => task.id !== deleteButton.dataset.deleteId);
    saveTasks();
    render();
    return;
  }
  const editButton = event.target.closest("[data-edit-id]");
  if (editButton) {
    editingId = editButton.dataset.editId;
    render();
    return;
  }
  if (event.target.closest("[data-cancel-edit-id]")) {
    editingId = null;
    render();
  }
});

filterButtons.forEach((button) => button.addEventListener("click", () => {
  filter = button.dataset.filter;
  editingId = null;
  render();
}));

clearCompletedButton.addEventListener("click", () => {
  tasks = tasks.filter((task) => !task.completed);
  editingId = null;
  saveTasks();
  render();
});

searchInput.addEventListener("input", render);
categoryFilter.addEventListener("change", render);
sortSelect.addEventListener("change", render);
listViewButton.addEventListener("click", () => { view = "list"; render(); });
calendarViewButton.addEventListener("click", () => { view = "calendar"; render(); });
document.querySelector("#previousMonth").addEventListener("click", () => {
  calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1);
  renderCalendar();
});
document.querySelector("#nextMonth").addEventListener("click", () => {
  calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1);
  renderCalendar();
});
document.querySelector("#clearDateFilter").addEventListener("click", () => {
  selectedDate = "";
  render();
});

exportButton.addEventListener("click", () => {
  const data = JSON.stringify({ format: "vazifalarim-backup", version: 1, exportedAt: new Date().toISOString(), tasks }, null, 2);
  const url = URL.createObjectURL(new Blob([data], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `vazifalarim-${dateKey()}-zaxira.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  storageNote.textContent = "Zaxira nusxa yuklab olindi.";
});

importInput.addEventListener("change", () => {
  const file = importInput.files && importInput.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      const source = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.tasks) ? parsed.tasks : null;
      if (!source) throw new Error("backup format");
      const imported = source.map(normalizeTask).filter(Boolean);
      if (!imported.length && source.length) throw new Error("no valid tasks");
      const ids = new Set(tasks.map((task) => task.id));
      const newTasks = imported.filter((task) => {
        if (ids.has(task.id)) return false;
        ids.add(task.id);
        return true;
      });
      tasks = [...newTasks, ...tasks];
      saveTasks();
      storageNote.textContent = `${newTasks.length} ta yangi vazifa import qilindi; mavjudlari saqlandi.`;
      render();
    } catch {
      storageNote.textContent = "Zaxira faylini o‘qib bo‘lmadi. JSON faylini tanlang.";
    }
    importInput.value = "";
  };
  reader.readAsText(file);
});

function updateNotificationButton() {
  if (!("Notification" in window)) {
    notificationsButton.textContent = "Eslatmalar qo‘llanmaydi";
    notificationsButton.disabled = true;
    return;
  }
  notificationsButton.disabled = false;
  notificationsButton.textContent = Notification.permission === "granted" ? "Eslatmalar yoqilgan" : "Eslatmalarni yoqish";
}

notificationsButton.addEventListener("click", async () => {
  if (!("Notification" in window)) {
    storageNote.textContent = "Bu brauzer bildirishnomalarni qo‘llamaydi.";
    return;
  }
  const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
  if (permission === "granted") {
    storageNote.textContent = "Eslatmalar yoqildi. Muddati kelgan vazifalar sayt ochiq paytda bildiriladi.";
    updateNotificationButton();
    notifyDueTasks();
  } else {
    storageNote.textContent = "Brauzer bildirishnomaga ruxsat bermadi. Ruxsatni sayt sozlamalaridan yoqishingiz mumkin.";
  }
});

function notifyDueTasks() {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const today = dateKey();
  let changed = false;
  tasks.filter((task) => !task.completed && task.dueDate && task.dueDate <= today).forEach((task) => {
    const key = `${task.id}:${task.dueDate}:${today}`;
    if (sentReminders[key]) return;
    const overdue = task.dueDate < today;
    new Notification(overdue ? "Muddati o‘tgan vazifa" : "Bugungi vazifa", {
      body: task.text,
      tag: `vazifalarim-${task.id}-${today}`
    });
    sentReminders[key] = true;
    changed = true;
  });
  if (changed) saveSentReminders();
}

window.addEventListener("storage", (event) => {
  if (event.key === STORAGE_KEY) {
    tasks = readTasks();
    render();
  }
});

render();
notifyDueTasks();
window.setInterval(notifyDueTasks, 60_000);
