// ---------- Elements ----------
const $ = (id) => document.getElementById(id);
const taskForm = $("taskForm");
const taskInput = $("taskInput");
const priorityInput = $("priorityInput");
const dueInput = $("dueInput");
const searchInput = $("searchInput");
const taskList = $("taskList");
const filterButtons = document.querySelectorAll(".filter-btn");

// ---------- State ----------
const STORAGE_KEY = "daystackTasks";
let tasks = loadTasks();
let currentFilter = "all";
let editingId = null;

// ---------- Storage ----------
function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch (error) {
    console.error("Could not load tasks:", error);
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch (error) {
    $("formError").textContent = "Your browser could not save this change.";
  }
}

// ---------- Dates ----------
// Today as YYYY-MM-DD in local time, the same format a date input uses
function getToday() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function formatDate(value) {
  return new Date(value + "T00:00:00").toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

// ---------- Rendering ----------
// Creates an element with a class and safe text (textContent never runs HTML)
function createElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function createButton(label, taskTitle, onClick) {
  const button = createElement("button", "", label);
  button.type = "button";
  button.setAttribute("aria-label", `${label} ${taskTitle}`);
  button.addEventListener("click", onClick);
  return button;
}

function createTaskItem(task) {
  const priority = task.priority || "low";
  const item = createElement("li", `task ${priority}`, "");
  if (task.completed) item.classList.add("done");

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.id = `check-${task.id}`;
  checkbox.checked = task.completed;
  checkbox.setAttribute("aria-label", `Completed: ${task.text}`);
  checkbox.addEventListener("change", () => toggleTask(task.id));

  const body = createElement("div", "", "");
  const meta = createElement("div", "meta", "");
  const label = createElement("span", "priority", `${priority[0].toUpperCase()}${priority.slice(1)} priority`);
  const bars = createElement("span", "bars", "");
  bars.setAttribute("aria-hidden", "true");
  label.prepend(bars);
  meta.append(label);

  if (task.due) {
    const overdue = !task.completed && task.due < getToday();
    const prefix = overdue ? "Overdue since" : task.due === getToday() ? "Due today," : "Due";
    meta.append(createElement("span", overdue ? "overdue" : "", `${prefix} ${formatDate(task.due)}`));
  }
  body.append(createElement("p", "title", task.text), meta);

  const actions = createElement("div", "actions", "");
  actions.append(
    createButton("Edit", task.text, () => startEdit(task.id)),
    createButton("Delete", task.text, () => deleteTask(task.id))
  );

  item.append(checkbox, body, actions);
  return item;
}

function renderTasks() {
  const search = searchInput.value.trim().toLowerCase();
  const visible = tasks.filter((task) => {
    const matchesFilter =
      currentFilter === "all" ||
      (currentFilter === "completed" ? task.completed : !task.completed);
    return matchesFilter && task.text.toLowerCase().includes(search);
  });

  // map turns each task object into a list item
  taskList.replaceChildren(...visible.map(createTaskItem));

  const empty = $("emptyMessage");
  empty.hidden = visible.length > 0;
  if (tasks.length === 0) empty.textContent = "Your stack is clear. Add your first task above.";
  else if (search) empty.textContent = "No tasks match your search.";
  else empty.textContent = `No ${currentFilter} tasks right now.`;

  updateStats();
}

function updateStats() {
  const total = tasks.length;
  const completed = tasks.filter((task) => task.completed).length;
  const active = total - completed;
  const overdue = tasks.filter((task) => !task.completed && task.due && task.due < getToday()).length;
  const percent = total ? Math.round((completed / total) * 100) : 0;

  $("countAll").textContent = total;
  $("countActive").textContent = active;
  $("countCompleted").textContent = completed;
  $("progressText").textContent = `${percent}%`;
  $("progressRing").style.setProperty("--value", `${percent}%`);
  $("progressRing").setAttribute("aria-valuenow", percent);
  $("progressNote").textContent = total ? `${completed} of ${total} completed` : "No tasks yet";
  $("summary").textContent = `${active} to do, ${overdue} overdue.`;
}

// ---------- Actions ----------
function toggleTask(id) {
  tasks = tasks.map((task) => (task.id === id ? { ...task, completed: !task.completed } : task));
  saveTasks();
  renderTasks();
  // Keep keyboard users on the same checkbox after the redraw
  const checkbox = $(`check-${id}`);
  if (checkbox) checkbox.focus();
}

function deleteTask(id) {
  tasks = tasks.filter((task) => task.id !== id);
  if (editingId === id) resetForm();
  saveTasks();
  renderTasks();
}

function startEdit(id) {
  const task = tasks.find((item) => item.id === id);
  if (!task) return;
  editingId = id;
  taskInput.value = task.text;
  priorityInput.value = task.priority || "low";
  dueInput.value = task.due || "";
  $("submitBtn").textContent = "Save task";
  $("cancelBtn").hidden = false;
  $("formError").textContent = "";
  taskInput.focus();
}

function resetForm() {
  editingId = null;
  taskForm.reset();
  $("submitBtn").textContent = "Add task";
  $("cancelBtn").hidden = true;
  $("formError").textContent = "";
}

// ---------- Events ----------
taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = taskInput.value.trim();

  if (!text) {
    $("formError").textContent = "Enter a task name before saving.";
    taskInput.focus();
    return;
  }

  const details = { text, priority: priorityInput.value, due: dueInput.value };

  if (editingId !== null) {
    tasks = tasks.map((task) => (task.id === editingId ? { ...task, ...details } : task));
  } else {
    tasks.push({ id: Date.now(), completed: false, ...details });
    // Show all tasks so the new one is not hidden by a filter or search
    searchInput.value = "";
    setFilter("all");
  }

  resetForm();
  saveTasks();
  renderTasks();
});

function setFilter(filter) {
  currentFilter = filter;
  filterButtons.forEach((button) => {
    const selected = button.dataset.filter === filter;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", selected);
    if (selected) $("listTitle").textContent = button.firstChild.textContent.trim();
  });
}

filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    setFilter(button.dataset.filter);
    renderTasks();
  });
});

$("cancelBtn").addEventListener("click", resetForm);
searchInput.addEventListener("input", renderTasks);

// ---------- Start ----------
function showToday() {
  const now = new Date();
  const stamp = $("today");
  stamp.dateTime = getToday();
  stamp.append(
    createElement("span", "", now.toLocaleDateString(undefined, { weekday: "long" })),
    createElement("strong", "", now.getDate()),
    createElement("span", "", now.toLocaleDateString(undefined, { month: "long" }))
  );
}

showToday();
renderTasks();