"use strict";

const STORAGE_KEY = "vazifalarim.tasks.v1";
const taskForm = document.querySelector("#taskForm");
const taskInput = document.querySelector("#taskInput");
const taskList = document.querySelector("#taskList");
const emptyState = document.querySelector("#emptyState");
const emptyTitle = document.querySelector("#emptyTitle");
const emptyCopy = document.querySelector("#emptyCopy");
const remainingCount = document.querySelector("#remainingCount");
const progressFill = document.querySelector("#progressFill");
const progressLabel = document.querySelector("#progressLabel");
const progressTrack = document.querySelector("#progressTrack");
const clearCompletedButton = document.querySelector("#clearCompleted");
const storageNote = document.querySelector("#storageNote");
const filterButtons = [...document.querySelectorAll("[data-filter]")];

let filter = "all";
let editingId = null;
let tasks = readTasks();

function readTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(saved)) return [];
    return saved.filter((task) =>
      task &&
      typeof task.id === "string" &&
      typeof task.text === "string" &&
      typeof task.completed === "boolean"
    );
  } catch {
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    storageNote.textContent = "Vazifalar faqat shu brauzerda saqlanadi.";
  } catch {
    storageNote.textContent = "Brauzer saqlashga ruxsat bermadi. Vazifalar vaqtincha ko‘rinadi.";
  }
}

function makeId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return String(Date.now()) + "-" + Math.random().toString(16).slice(2);
}

function visibleTasks() {
  if (filter === "active") return tasks.filter((task) => !task.completed);
  if (filter === "completed") return tasks.filter((task) => task.completed);
  return tasks;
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
      if (!updatedText) {
        editInput.focus();
        return;
      }
      tasks = tasks.map((entry) =>
        entry.id === task.id ? { ...entry, text: updatedText } : entry
      );
      editingId = null;
      saveTasks();
      render();
    });

    item.append(editForm);
    requestAnimationFrame(() => {
      editInput.focus();
      editInput.select();
    });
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

  const title = document.createElement("span");
  title.className = "task-title";
  title.textContent = task.text;
  label.append(checkbox, checkmark, title);

  const controls = document.createElement("div");
  controls.className = "task-controls";
  controls.append(
    makeButton("Tahrirlash", "edit-button", "editId", task.id),
    makeButton("O‘chirish", "delete-button", "deleteId", task.id)
  );
  item.append(label, controls);
  return item;
}

function render() {
  const completed = tasks.filter((task) => task.completed).length;
  const remaining = tasks.length - completed;
  const progress = tasks.length === 0 ? 0 : Math.round((completed / tasks.length) * 100);

  remainingCount.textContent = remaining + " ta vazifa qoldi";
  progressLabel.textContent = progress + "%";
  progressFill.style.width = progress + "%";
  progressTrack.setAttribute("aria-valuenow", String(progress));
  clearCompletedButton.disabled = completed === 0;

  filterButtons.forEach((button) => {
    const selected = button.dataset.filter === filter;
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  });

  taskList.replaceChildren();
  const shownTasks = visibleTasks();
  shownTasks.forEach((task) => taskList.append(makeTaskRow(task)));
  emptyState.hidden = shownTasks.length > 0;

  if (tasks.length === 0) {
    emptyTitle.textContent = "Hozircha vazifa yo‘q";
    emptyCopy.textContent = "Birinchi vazifangizni yuqoriga yozing.";
  } else if (shownTasks.length === 0 && filter === "active") {
    emptyTitle.textContent = "Barcha vazifalar bajarildi";
    emptyCopy.textContent = "Ajoyib! Yangi vazifa qo‘shishingiz mumkin.";
  } else if (shownTasks.length === 0 && filter === "completed") {
    emptyTitle.textContent = "Bajarilgan vazifa yo‘q";
    emptyCopy.textContent = "Vazifa tugagach, yonidagi doirani belgilang.";
  }
}

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = taskInput.value.trim();
  if (!text) return;

  tasks.unshift({ id: makeId(), text, completed: false });
  taskInput.value = "";
  filter = "all";
  saveTasks();
  render();
  taskInput.focus();
});

taskList.addEventListener("change", (event) => {
  const checkbox = event.target.closest("[data-complete-id]");
  if (!checkbox) return;

  tasks = tasks.map((task) =>
    task.id === checkbox.dataset.completeId
      ? { ...task, completed: checkbox.checked }
      : task
  );
  saveTasks();
  render();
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

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    filter = button.dataset.filter;
    editingId = null;
    render();
  });
});

clearCompletedButton.addEventListener("click", () => {
  tasks = tasks.filter((task) => !task.completed);
  editingId = null;
  saveTasks();
  render();
});

window.addEventListener("storage", (event) => {
  if (event.key === STORAGE_KEY) {
    tasks = readTasks();
    render();
  }
});

render();
