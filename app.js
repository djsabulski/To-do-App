// ---------- 1. SETTINGS: paste your two Supabase values here ----------
// Use the PUBLISHABLE key (sb_publishable_...). Never the secret key.
const SUPABASE_URL = "https://hksjitpuudtzykxmqzvf.supabase.co";
const SUPABASE_KEY = "sb_publishable_TrJEWdjz1hohVRwxNpPTFQ_sAQrozMG";


// ---------- 2. SETUP ----------
// A shortcut for finding things on the page by their id
const $ = (id) => document.getElementById(id);

function showMessage(text, isError = false) {
  $("message").textContent = text;
  $("message").classList.toggle("error", isError);
}

if (SUPABASE_URL.startsWith("PASTE") || SUPABASE_KEY.startsWith("PASTE")) {
  showMessage("Almost there: add your Supabase URL and publishable key at the top of app.js.", true);
  throw new Error("Supabase settings are missing in app.js");
}

// "db" is our connection to Supabase
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);


// ---------- 3. LOGGING IN AND OUT ----------
$("auth-form").addEventListener("submit", async (event) => {
  event.preventDefault(); // stop the browser from reloading the page
  showMessage("");

  const email = $("email").value;
  const password = $("password").value;

  if (event.submitter?.value === "signup") {
    const { data, error } = await db.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin },
    });
    if (error) return showMessage(error.message, true);
    // No session yet means Supabase wants the email confirmed first
    if (!data.session) showMessage("Check your email for a link to confirm your account.");
  } else {
    const { error } = await db.auth.signInWithPassword({ email, password });
    if (error) return showMessage(error.message, true);
  }

  $("password").value = "";
});

$("logout").addEventListener("click", async () => {
  const { error } = await db.auth.signOut();
  if (error) showMessage(error.message, true);
});

// Supabase runs this when the page loads and on every login or logout
let currentUser = null;
db.auth.onAuthStateChange((event, session) => {
  const user = session?.user.id ?? null;
  $("auth-screen").hidden = user !== null;
  $("todo-screen").hidden = user === null;

  if (user !== currentUser) {
    currentUser = user;
    $("list").replaceChildren(); // clear the previous person's list
    $("count").textContent = "";
    showMessage("");
    if (user) setTimeout(loadTodos, 0); // let Supabase finish logging in first
  }
});


// ---------- 4. TO-DOS: read, add, update, delete ----------
async function loadTodos() {
  const { data, error } = await db
    .from("todos")
    .select("id, task, is_done, due_date")
    .order("due_date", { ascending: true, nullsFirst: false }) // soonest first, undated last
    .order("created_at"); // same date (or no date): oldest first
  if (error) return showMessage(error.message, true);
  drawTodos(data);
}

$("add-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const task = $("new-todo").value.trim();
  if (!task) return;
  const due_date = $("new-due-date").value || null; // null means "no due date"

  const button = $("add-form").querySelector("button");
  button.disabled = true; // prevents adding the same item twice
  await save(db.from("todos").insert({ task, due_date }), () => {
    $("new-todo").value = "";
    $("new-due-date").value = "";
  });
  button.disabled = false;
});

// Runs one database change, then reloads the list so the page matches it
async function save(change, onSuccess) {
  const { error } = await change;
  if (!error && onSuccess) onSuccess();
  await loadTodos();
  showMessage(error ? error.message : "", Boolean(error));
}


// ---------- 5. DRAWING THE LIST ----------
function drawTodos(todos) {
  const left = todos.filter((todo) => !todo.is_done).length;
  if (todos.length === 0) $("count").textContent = "Nothing here yet. Add your first to-do.";
  else if (left === 0) $("count").textContent = "All done.";
  else $("count").textContent = `${left} left to do`;

  $("list").replaceChildren(...todos.map(drawTodo));
}

// Today's date in the user's own time zone, written like "2026-01-31"
function getToday() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0"); // months count from 0
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

// The small line under a to-do, such as "Due Jan 31, 2026"
function drawDueDate(todo) {
  // Adding a time makes the browser read the date in local time, not UTC
  const date = new Date(`${todo.due_date}T00:00`).toLocaleDateString(undefined, {
    year: "numeric", month: "short", day: "numeric",
  });
  // Dates written year-month-day can be compared directly as text
  const isOverdue = !todo.is_done && todo.due_date < getToday();

  const due = document.createElement("span");
  due.className = "due";
  due.classList.toggle("overdue", isOverdue);
  due.textContent = isOverdue ? `Overdue: ${date}` : `Due ${date}`;
  return due;
}

function drawTodo(todo) {
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = todo.is_done;
  checkbox.addEventListener("change", () =>
    save(db.from("todos").update({ is_done: checkbox.checked }).eq("id", todo.id))
  );

  const text = document.createElement("span");
  text.className = "task";
  text.textContent = todo.task; // textContent keeps typed-in HTML from running

  const details = document.createElement("span");
  details.className = "details";
  details.append(text);
  if (todo.due_date) details.append(drawDueDate(todo));

  const label = document.createElement("label");
  label.append(checkbox, details);

  const remove = document.createElement("button");
  remove.className = "link";
  remove.textContent = "Delete";
  remove.setAttribute("aria-label", `Delete ${todo.task}`);
  remove.addEventListener("click", () =>
    save(db.from("todos").delete().eq("id", todo.id))
  );

  const item = document.createElement("li");
  item.classList.toggle("done", todo.is_done);
  item.append(label, remove);
  return item;
}
