const byId = (id) => document.getElementById(id);
const tabs = [...document.querySelectorAll(".tabs button")];
const tasks = [...document.querySelectorAll("#steps input")];
const answers = [...byId("answers").children];
let remaining = 1500;
let deadline;
let interval;

function show(index) {
  tabs.forEach((tab, i) => {
    tab.setAttribute("aria-pressed", String(i === index));
    byId("steps").children[i].hidden = i !== index;
  });
}
function progress() {
  const count = tasks.filter((task) => task.checked).length;
  document.querySelector("progress").value = count;
  byId("count").textContent = count + " din 3";
}
function renderTime() {
  const seconds = Math.ceil(remaining);
  byId("clock").textContent = [Math.floor(seconds / 60), seconds % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
function pause() {
  clearInterval(interval);
  interval = null;
  byId("toggle").textContent = remaining ? "Continuă" : "Reia sesiunea";
}
function tick() {
  remaining = Math.max(0, (deadline - Date.now()) / 1000);
  renderTime();
  if (!remaining) pause();
}
function start() {
  if (interval) return;
  if (!remaining) remaining = 1500;
  deadline = Date.now() + remaining * 1000;
  interval = setInterval(tick, 250);
  byId("toggle").textContent = "Pauză";
  tick();
}
tabs.forEach((tab, i) => (tab.onclick = () => show(i)));
tasks.forEach((task) => (task.onchange = progress));
byId("focus").onclick = () => {
  show(1);
  start();
  byId("toggle").focus();
};
byId("toggle").onclick = () => (interval ? pause() : start());
byId("practice").onclick = () => {
  pause();
  show(2);
  answers[0].focus();
};
answers.forEach(
  (answer, i) =>
    (answer.onclick = () => {
      answers.forEach((option) =>
        option.setAttribute("aria-pressed", String(option === answer)),
      );
      byId("feedback").textContent =
        i === 1
          ? "Corect! Ordinea permite eliminarea unei jumătăți la fiecare pas."
          : "Mai încearcă. Ce îți permite să elimini jumătate din vector?";
    }),
);
byId("restart").onclick = () => {
  pause();
  remaining = 1500;
  renderTime();
  byId("toggle").textContent = "Pornește";
  tasks.forEach((task) => (task.checked = task.defaultChecked));
  answers.forEach((answer) => answer.removeAttribute("aria-pressed"));
  byId("feedback").textContent = "";
  progress();
  show(0);
};
byId("restart").click();
