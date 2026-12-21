import "./style.css";

type Choice = { semester: number; branch: string; batch: number; sections: Record<string, string> };
type Group = { id: string; title: string; sections: string[] };
type Batch = { batch: number; choices: Group[] };
type Branch = { name: string | null; batches: Batch[] };
type Semester = { semester: number; year: number | null; branches: Record<string, Branch> };
type Options = { semesters: Semester[] };
type LoginReply = { ok: boolean; message: string; options?: Options; choice?: Choice | null };

const form = document.querySelector<HTMLFormElement>("#login-form")!;
const identifier = document.querySelector<HTMLInputElement>("#identifier")!;
const password = document.querySelector<HTMLInputElement>("#password")!;
const message = document.querySelector<HTMLParagraphElement>("#message")!;
const submit = document.querySelector<HTMLButtonElement>("#submit-button")!;
const back = document.querySelector<HTMLButtonElement>("#back-button")!;
const link = document.querySelector<HTMLAnchorElement>("#portal-link")!;
const toggle = document.querySelector<HTMLButtonElement>("#show-password")!;
const credentials = document.querySelector<HTMLDivElement>("#credentials")!;
const classes = document.querySelector<HTMLDivElement>("#classes")!;
const semesterSelect = document.querySelector<HTMLSelectElement>("#semester")!;
const branchSelect = document.querySelector<HTMLSelectElement>("#branch")!;
const batchSelect = document.querySelector<HTMLSelectElement>("#batch")!;
const sectionList = document.querySelector<HTMLDivElement>("#sections")!;
const token = window.location.hash.slice(1);
window.history.replaceState(null, "", window.location.pathname);

let step: "lms" | "attendance" | "classes" | "done" = "lms";
let options: Options = { semesters: [] };

function fill(select: HTMLSelectElement, items: [string, string][], wanted: string | undefined): void {
  select.replaceChildren(...items.map(([value, label]) => new Option(label, value)));
  if (wanted !== undefined && items.some(([value]) => value === wanted)) select.value = wanted;
}

function semester(): Semester | undefined {
  return options.semesters.find((s) => String(s.semester) === semesterSelect.value);
}

function branch(): Branch | undefined {
  return semester()?.branches[branchSelect.value];
}

function batch(): Batch | undefined {
  return branch()?.batches.find((b) => String(b.batch) === batchSelect.value);
}

// Each select narrows the next one, keeping a choice while it still exists.
function showClasses(choice: Partial<Choice>): void {
  fill(
    semesterSelect,
    options.semesters.map((s) => [String(s.semester), `Semester ${s.semester}`]),
    choice.semester === undefined ? semesterSelect.value : String(choice.semester),
  );
  const branches = Object.entries(semester()?.branches ?? {});
  fill(branchSelect, branches.map(([code, b]) => [code, b.name ?? code]), choice.branch ?? branchSelect.value);
  fill(
    batchSelect,
    (branch()?.batches ?? []).map((b) => [String(b.batch), `Batch ${b.batch}`]),
    choice.batch === undefined ? batchSelect.value : String(choice.batch),
  );
  sectionList.replaceChildren();
  for (const group of batch()?.choices ?? []) {
    const label = document.createElement("label");
    label.textContent = group.title;
    const select = document.createElement("select");
    select.dataset.group = group.id;
    select.setAttribute("aria-label", group.title);
    fill(select, group.sections.map((section) => [section, section]), choice.sections?.[group.id]);
    label.htmlFor = select.id = `group-${group.id}`;
    sectionList.append(label, select);
  }
}

function pickedChoice(): Choice {
  const sections: Record<string, string> = {};
  for (const select of sectionList.querySelectorAll<HTMLSelectElement>("select")) {
    if (select.dataset.group) sections[select.dataset.group] = select.value;
  }
  return { semester: Number(semesterSelect.value), branch: branchSelect.value, batch: Number(batchSelect.value), sections };
}

semesterSelect.addEventListener("change", () => showClasses({}));
branchSelect.addEventListener("change", () => showClasses({}));
batchSelect.addEventListener("change", () => showClasses({}));

function setMessage(text: string, error = false): void {
  message.textContent = text;
  message.hidden = !text;
  message.classList.toggle("error", error);
}

function render(): void {
  const attendance = step === "attendance";
  const picking = step === "classes";
  document.querySelector("#step-pill")!.textContent = step === "done" ? "Connected" : `Step ${picking ? 3 : attendance ? 2 : 1} of 3`;
  document.querySelector("#step-hint")!.textContent = picking
    ? "Check your classes for the timetable."
    : attendance
      ? "Now connect your attendance account."
      : "Connect your LMS account first.";
  document.querySelector("#account-label")!.textContent = picking ? "Timetable" : attendance ? "Attendance portal" : "LMS";
  document.querySelector("#account-title")!.textContent = picking ? "Your classes" : "Connect your account";
  credentials.hidden = picking;
  classes.hidden = !picking;
  // Hidden fields must not block the form's own validation.
  identifier.disabled = password.disabled = picking;
  document.querySelector("#identifier-label")!.textContent = attendance ? "Institute email" : "Roll number";
  identifier.type = attendance ? "email" : "text";
  identifier.name = attendance ? "email" : "username";
  identifier.autocomplete = attendance ? "email" : "username";
  submit.textContent = picking ? "Save classes" : "Continue";
  back.hidden = !attendance;
  link.hidden = !attendance;
  if (step === "done") {
    form.innerHTML = '<div class="heading"><span class="eyebrow">Connected</span><h2>All set</h2></div><p class="success">Your accounts and classes are saved on this computer. You can close this tab.</p>';
    back.hidden = true;
    link.hidden = true;
  }
}

toggle.addEventListener("click", () => {
  const visible = password.type === "password";
  password.type = visible ? "text" : "password";
  toggle.textContent = visible ? "Hide" : "Show";
  toggle.setAttribute("aria-label", visible ? "Hide password" : "Show password");
});

back.addEventListener("click", () => {
  step = "lms";
  identifier.value = "";
  password.value = "";
  setMessage("");
  render();
  identifier.focus();
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!token || step === "done") {
    setMessage("Start this page with `bunkialo login` in your terminal.", true);
    return;
  }
  const account = identifier.value.trim();
  const secret = password.value;
  const picking = step === "classes";
  if (!picking && (!account || !secret)) return;
  const [path, body] =
    step === "lms"
      ? ["/api/lms", { username: account, password: secret }]
      : step === "attendance"
        ? ["/api/attendance", { email: account, password: secret }]
        : ["/api/classes", { choice: options.semesters.length ? pickedChoice() : null }];
  submit.disabled = true;
  submit.textContent = picking ? "Saving…" : "Connecting…";
  setMessage("");
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Bunkialo-Token": token },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const result = (await response.json()) as LoginReply;
    if (!response.ok || !result.ok) {
      setMessage(result.message || "Could not connect your account.", true);
      return;
    }
    password.value = "";
    identifier.value = "";
    if (step === "attendance") {
      options = result.options ?? { semesters: [] };
      showClasses(result.choice ?? {});
    }
    step = step === "lms" ? "attendance" : step === "attendance" ? "classes" : "done";
    render();
    if (step === "attendance") identifier.focus();
  } catch {
    setMessage("The local Bunkialo login window is unavailable. Run `bunkialo login` again.", true);
  } finally {
    if (step !== "done") {
      submit.disabled = false;
      submit.textContent = step === "classes" ? "Save classes" : "Continue";
    }
  }
});

render();
