import { localDay, nextStreak } from "/ui/activity.js";
import { showFailure, requestAI, escapeText } from "/ui/common.js";
import { auth, db } from "/auth/firebase.js";
import {
  onAuthStateChanged,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-auth.js";
import {
  addDoc,
  setDoc,
  collection,
  doc,
  query,
  where,
  orderBy,
  getDocs,
  getDoc,
  updateDoc,
  limit,
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";

let currentUser = null;
const today = new Date();
today.setHours(0, 0, 0, 0);
const greetingElement = document.getElementById("greeting");

const logoutBtn = document.getElementById("logoutBtn");
const form = document.getElementById("StudyPlanForm");
const loading = document.getElementById("loading");
const output = document.getElementById("planOutput");
const goalForm = document.getElementById("studyGoal");

function hideLoader() {
  const loader = document.getElementById("loader");
  if (!loader) return;

  loader.classList.add("hide");

  setTimeout(() => {
    loader.remove();
  }, 600);
}

async function getDataFromUser() {
  createUserInfoForm("dataForm");
  const submitForm = document.getElementById("user-info-form");
  const formData = document.getElementById("dataForm");
  formData.style.display = "block";
  submitForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const level = document.getElementById("level").value.trim();
    const age = document.getElementById("age").value.trim();
    const country = document.getElementById("country").value.trim();
    const major = document.getElementById("major").value.trim();

    if (!level || !age || !country || !major) {
      alert("Completează toate câmpurile.");
      return;
    }

    try {
      const user = auth.currentUser;

      await setDoc(doc(db, "userData", user.uid), {
        userId: user.uid,
        level,
        age,
        country,
        major,
        createdAt: new Date(),
      });
      formData.style.display = "none";
      alert("Profilul tău a fost salvat.");
    } catch (err) {
      console.log(err);
    }
  });
}

function createUserInfoForm(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = `
        <form id="user-info-form">
            <h3>Date utilizator</h3>

            <label>
                Nivel educație
                <select name="education_level" id = "level" required>
                    <option value="">Alege</option>
                    <option value="high_school">Liceu</option>
                    <option value="bachelor">Licență</option>
                    <option value="master">Master</option>
                    <option value="phd">Doctorat</option>
                    <option value="other">Alta</option>
                </select>
            </label>

            <label>
                Vârsta
                <input type="number" name="age" min="10" max="100" id ="age" required />
            </label>

            <label>
                Țara
                <input type="text" name="country" placeholder="e.g. Romania" id="country" required />
            </label>

            <label>
                Specializare/Domeniu
                <input type="text" name="major" placeholder="e.g. Informatică / Teologie" id = "major" required />
            </label>

            <button type="submit" id = "submitUserData">Salvează</button>
        </form>
    `;
}

function initPlansForm() {
  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const grade = document.getElementById("grade").value.trim();
    const subject = document.getElementById("subject").value.trim();
    const title = document.getElementById("title").value.trim();
    const days = document.getElementById("days").value.trim();
    const hours = document.getElementById("hours").value.trim();

    const formData = {
      grade,
      subject,
      title,
      days: days ? Number(days) : null,
      hours: hours ? Number(hours) : null,
    };

    form.querySelector("button[type=submit]").disabled = true;
    loading.style.display = "block";
    output.innerHTML = "";

    try {
      const res = await requestAI("/.netlify/functions/generatePlan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Eroare la generare plan");

      await addDoc(collection(db, "studyPlans"), {
        ...formData,
        userId: currentUser.uid,
        createdAt: new Date(),
        plan: result.plan,
      });

      displayFormattedPlan(result.plan);
      await displayPlansHistory().catch(showFailure);
    } catch (err) {
      output.textContent = err.message;
    } finally {
      form.querySelector("button[type=submit]").disabled = false;
      loading.style.display = "none";
    }
  });
}

function displayFormattedPlan(plan) {
  output.innerHTML = "";
  if (!plan || plan.length === 0) {
    output.innerHTML = "<p>Planul este gol sau nu a fost generat corect.</p>";
    return;
  }

  plan.forEach((day) => {
    const dayDiv = document.createElement("div");
    dayDiv.innerHTML = `<h3>${escapeText(day.day)}</h3>`;
    dayDiv.className = "plan-day";
    const ul = document.createElement("ul");
    day.tasks.forEach((task) => {
      const li = document.createElement("li");
      li.className = "task";
      li.innerHTML = `
        <strong>${escapeText(task.title)}</strong>: ${escapeText(task.description)}
        <em><span class="duration">(${escapeText(task.duration)} min)</span></em>
      `;
      ul.appendChild(li);
    });
    dayDiv.appendChild(ul);
    output.appendChild(dayDiv);
  });
}

function emptyState(container, title, hint, icon = "") {
  const box = document.createElement("div");
  box.className = "placeholder " + icon;
  const label = document.createElement("strong");
  label.textContent = title;
  const caption = document.createElement("p");
  caption.textContent = hint;
  box.append(label, caption);
  container.replaceChildren(box);
}

async function displayPlansHistory() {
  const plans = query(
    collection(db, "studyPlans"),
    where("userId", "==", currentUser.uid),
    orderBy("createdAt", "desc"),
    limit(5),
  );

  const snapshot = await getDocs(plans);
  const displayHistory = document.getElementById("displayHistory");
  displayHistory.innerHTML = "";
  el("searchForm").hidden = snapshot.empty;
  el("noMatches").hidden = true;

  if (snapshot.empty) {
    emptyState(
      displayHistory,
      "Niciun plan salvat",
      "Completează formularul de studiu pentru a genera primul plan.",
    );
    return;
  }

  const dl = document.createElement("dl");
  dl.className = "history";

  snapshot.forEach((doc) => {
    const data = doc.data();
    const dt = document.createElement("dt");
    const open = document.createElement("button");
    open.type = "button";
    open.textContent = data.subject + " · " + data.title;
    open.onclick = () => {
      displayFormattedPlan(data.plan);
      output.scrollIntoView({ block: "center" });
    };
    dt.append(open);

    const dd = document.createElement("dd");
    const createdAtDate =
      data.createdAt instanceof Date
        ? data.createdAt
        : data.createdAt?.toDate?.() || new Date(0);
    dd.innerHTML = `creat la: ${createdAtDate.toLocaleDateString()}`;

    dl.appendChild(dt);
    dl.appendChild(dd);
  });

  displayHistory.appendChild(dl);
  filterPlans();
}

async function displaySessionsHistory() {
  const sessions = query(
    collection(db, "studySessions"),
    where("userId", "==", currentUser.uid),
    orderBy("createdAt", "desc"),
    limit(5),
  );

  const snapshot = await getDocs(sessions);
  const displaySessHistory = document.getElementById("displaySessions");
  displaySessHistory.replaceChildren();
  if (snapshot.empty)
    return emptyState(
      displaySessHistory,
      "Nicio sesiune salvată",
      "Pornește cronometrul sau adaugă manual timpul de studiu.",
    );
  const dl = document.createElement("dl");
  dl.className = "sessHistory";

  snapshot.forEach((doc) => {
    const data = doc.data();
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    const seconds = data.seconds;
    let result = "";
    let hours, mins, sec;
    hours = Math.floor(seconds / 3600);
    mins = Math.floor((seconds % 3600) / 60);
    sec = seconds % 60;

    result = `${hours.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
    dt.innerHTML = `<b>${escapeText(data.tag)}</b> · ${escapeText(data.title)}(<span class="duration">${result}</span> ) `;

    const description = data.description ? data.description : "";
    dd.textContent = `${description}`;

    dl.appendChild(dt);
    dl.appendChild(dd);
  });

  displaySessHistory.appendChild(dl);
}

async function refreshActivity() {
  const updates = [
    displaySessionsHistory,
    updateProgressChart,
    loadTagSuggestions,
    loadTitleSuggestions,

    drawWeeklyChart,
    renderHeatmap,
    displayXp,
    async () => {
      await updateStudyStreak();
      await displayStreak();
    },
  ];
  const results = await Promise.allSettled(updates.map((update) => update()));
  if (results.some((result) => result.status === "rejected")) showFailure();
}

let timerActive = false,
  pomodoroActive = false;
function initTimerLogic() {
  let elapsed = 0,
    started = 0,
    interval,
    rounds = 0,
    breaks = 0;
  function render() {
    el("time").textContent = formatTime(
      Math.floor((elapsed + (started ? Date.now() - started : 0)) / 1000),
    );
  }
  function pause() {
    if (started) elapsed += Date.now() - started;
    started = 0;
    clearInterval(interval);
    render();
  }
  function reset() {
    pause();
    elapsed = rounds = breaks = 0;
    timerActive = false;
    render();
    notice("");
  }
  el("startBtn").onclick = () => {
    if (started) return;
    timerActive = true;
    started = Date.now();
    rounds++;
    interval = setInterval(render, 250);
    notice("Sesiune în curs");
  };
  el("pauseBtn").onclick = () => {
    if (started) {
      pause();
      breaks++;
      notice("În pauză");
    }
  };
  el("resetBtn").onclick = reset;
  el("clock").onsubmit = async (e) => {
    e.preventDefault();
    pause();
    const seconds = Math.floor(elapsed / 1000);
    if (!seconds) return notice("Pornește cronometrul înainte de salvare.");
    await saveFocus(
      {
        seconds,
        title: el("sessionTitle").value.trim() || "Sesiune de studiu",
        description: el("sessionDescription").value.trim(),
        tag: el("sessionTag").value.trim() || "Altele",
        breaks,
        rounds,
      },
      () => {
        reset();
        el("clock").reset();
      },
    );
  };
}
async function saveFocus(data, reset) {
  const buttons = document.querySelectorAll(".focus button");
  buttons.forEach((b) => (b.disabled = true));
  try {
    await addDoc(collection(db, "studySessions"), {
      ...data,
      userId: currentUser.uid,
      createdAt: new Date(),
    });
    reset();
    notice("Sesiune salvată · " + duration(data.seconds));
    await refreshActivity();
  } catch {
    notice("Nu am putut salva sesiunea. Încearcă din nou.");
  } finally {
    buttons.forEach((b) => (b.disabled = false));
  }
}
const inputs = [el("minutes"), el("breakMinutes"), el("cycles")];
let round = 1,
  rest = false,
  left = 1500,
  worked = 0,
  intervalId,
  lastTick;
function renderPomodoro() {
  const sec = Math.ceil(left);
  el("timePomodoro").textContent =
    String(Math.floor(sec / 60)).padStart(2, "0") +
    ":" +
    String(sec % 60).padStart(2, "0");
}
function pausePomodoro() {
  clearInterval(intervalId);
  intervalId = null;
}
function resetPomodoro() {
  pausePomodoro();
  pomodoroActive = false;
  round = 1;
  worked = 0;
  rest = false;
  inputs.forEach((i) => (i.disabled = false));
  left = Number(inputs[0].value) * 60;
  renderPomodoro();
  notice("");
}
inputs[0].oninput = resetPomodoro;
async function savePomodoro() {
  pausePomodoro();
  if (worked < 1) return notice("Nu ai încă timp de studiu de salvat.");
  await saveFocus(
    {
      seconds: Math.floor(worked),
      title: "Sesiune Pomodoro",
      tag: "Pomodoro",
      description: "Runda " + round,
      rounds: round,
      breaks: round - 1,
    },
    resetPomodoro,
  );
}
function tick() {
  const now = Date.now();
  let delta = Math.max(0, (now - lastTick) / 1000);
  lastTick = now;
  while (delta > 0) {
    const used = Math.min(delta, left);
    delta -= used;
    left -= used;
    if (!rest) worked += used;
    if (left <= 0) {
      if (!rest && round >= Number(inputs[2].value)) {
        renderPomodoro();
        savePomodoro();
        return;
      }
      if (rest) round++;
      rest = !rest;
      left = Number(inputs[rest ? 1 : 0].value) * 60;
    }
  }
  renderPomodoro();
  notice(
    (rest ? "Pauză" : "Studiu") +
      " · Runda " +
      round +
      " din " +
      inputs[2].value,
  );
}
el("startBtnPomodoro").onclick = () => {
  if (intervalId || inputs.some((i) => !i.reportValidity())) return;
  if (left <= 0) return notice("Salvează sau resetează sesiunea.");
  pomodoroActive = true;
  inputs.forEach((i) => (i.disabled = true));
  lastTick = Date.now();
  intervalId = setInterval(tick, 250);
  tick();
};
el("pauseBtnPomodoro").onclick = () => {
  pausePomodoro();
  notice("Cronometru oprit temporar");
};
el("stopBtnPomodoro").onclick = savePomodoro;
el("resetBtnPomodoro").onclick = resetPomodoro;

goalForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  let goal = document.getElementById("timeGoal").value.trim();
  let parts = goal.split(":");
  let hours = parseInt(parts[0]);
  let minutes = parseInt(parts[1]);
  let seconds = 60 * minutes + 3600 * hours;

  const prevGoal = query(
    collection(db, "studyGoal"),
    where("userId", "==", currentUser.uid),
    where("date", ">=", today),
  );

  const snapshot = await getDocs(prevGoal);

  if (snapshot.empty) {
    await addDoc(collection(db, "studyGoal"), {
      userId: currentUser.uid,
      goal: seconds,
      date: new Date(),
    });
    alert("Obiectiv salvat cu succes!");
  } else {
    const docRef = snapshot.docs[0].ref;
    await updateDoc(docRef, {
      goal: seconds,
      date: new Date(),
    });
    alert("Obiectiv actualizat cu succes!");
  }

  updateProgressChart();
});

async function getTodayStudyTime() {
  let todayStudyTime = 0;
  let todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  let tomorrowStart = new Date(todayStart);
  tomorrowStart.setDate(tomorrowStart.getDate() + 1);
  const sessionsToday = query(
    collection(db, "studySessions"),
    where("userId", "==", currentUser.uid),
    where("createdAt", ">=", todayStart),
    where("createdAt", "<", tomorrowStart),
  );

  const snapshot = await getDocs(sessionsToday);
  snapshot.forEach((doc) => {
    const data = doc.data();
    todayStudyTime += data.seconds || 0;
  });

  return todayStudyTime;
}

function formatTime(time) {
  let hours = Math.floor(time / 3600);
  let minutes = Math.floor((time % 3600) / 60);
  let seconds = Math.floor(time % 60);

  let result = `${hours.toString().padStart(2, 0)}:${minutes.toString().padStart(2, 0)}:${seconds.toString().padStart(2, 0)}`;
  return result;
}

async function loadTagSuggestions() {
  const sessionsQuery = query(
    collection(db, "studySessions"),
    where("userId", "==", currentUser.uid),
  );

  const snapshot = await getDocs(sessionsQuery);
  const tagSet = new Set();
  snapshot.forEach((doc) => {
    const tag = doc.data().tag?.trim();
    if (tag) tagSet.add(tag);
  });

  const tagSuggestions = document.getElementById("tagSuggestions");
  tagSuggestions.innerHTML = "";

  tagSet.forEach((tag) => {
    const option = document.createElement("option");
    option.value = tag;
    tagSuggestions.appendChild(option);
  });
}

async function loadTitleSuggestions() {
  const sessionsQuery = query(
    collection(db, "studySessions"),
    where("userId", "==", currentUser.uid),
  );

  const snapshot = await getDocs(sessionsQuery);
  const titleSet = new Set();

  snapshot.forEach((doc) => {
    const title = doc.data().title?.trim();
    if (title) titleSet.add(title);
  });

  const titleSuggestions = document.getElementById("titleSuggestions");
  titleSuggestions.innerHTML = "";

  titleSet.forEach((tag) => {
    const option = document.createElement("option");
    option.value = tag;
    titleSuggestions.appendChild(option);
  });
}

function el(id) {
  return document.getElementById(id);
}
el("date").textContent = new Date().toLocaleDateString("ro-RO", {
  weekday: "long",
  day: "numeric",
  month: "long",
});
el("menu").onclick = () =>
  el("menu").setAttribute(
    "aria-expanded",
    el("menu").getAttribute("aria-expanded") !== "true",
  );
const modes = [...document.querySelectorAll(".modes button")];
modes.forEach(
  (b, index) =>
    (b.onclick = () => {
      if (timerActive || pomodoroActive)
        return notice(
          "Oprește sau salvează sesiunea înainte de a schimba modul.",
        );
      notice("");
      modes.forEach((button, i) => {
        button.setAttribute("aria-pressed", i === index);
        el("modes").children[i].hidden = i !== index;
      });
    }),
);
function notice(text) {
  el("status").textContent = text;
}
function duration(sec) {
  const min = Math.floor(sec / 60);
  if (min >= 60 && min % 60 === 0) return min / 60 + " h";
  return min >= 60
    ? Math.floor(min / 60) + " h " + (min % 60) + " min"
    : min
      ? min + " min"
      : sec + " s";
}
async function updateProgressChart() {
  const [total, goals] = await Promise.all([
    getTodayStudyTime(),
    getDocs(
      query(
        collection(db, "studyGoal"),
        where("userId", "==", currentUser.uid),
        orderBy("date", "desc"),
        limit(1),
      ),
    ),
  ]);
  const goal = goals.docs[0]?.data().goal || 0;
  const pct = goal ? Math.min(100, Math.floor((total * 100) / goal)) : 0;
  el("ring").style.setProperty("--progress", pct + "%");
  el("ring").classList.toggle("unset", !goal);
  el("percent").parentElement.hidden = !goal;
  el("percent").textContent = pct + "%";
  el("todayTime").textContent =
    !goal && !total
      ? "Niciun obiectiv setat"
      : duration(total) + (goal ? " din " + duration(goal) : " astăzi");
  el("remaining").textContent = !goal
    ? "Alege cât timp vrei să studiezi."
    : total >= goal
      ? "Ai atins obiectivul de azi!"
      : "Mai ai " + duration(goal - total) + " până la obiectiv.";
  if (goal) el("timeGoal").value = formatTime(goal).slice(0, 5);
}
async function drawWeeklyChart() {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  const sessions = await getDocs(
    query(
      collection(db, "studySessions"),
      where("userId", "==", currentUser.uid),
      where("createdAt", ">=", first),
    ),
  );
  const days = Array(7).fill(0),
    subjects = new Map();
  const dates = days.map((_, i) => localDay(first, i));
  sessions.forEach((doc) => {
    const data = doc.data(),
      day = dates.indexOf(localDay(data.createdAt.toDate()));
    if (day < 0) return;
    const seconds = Number(data.seconds) || 0,
      subject = data.tag || "Altele";
    days[day] += seconds;
    if (day === 6)
      subjects.set(subject, (subjects.get(subject) || 0) + seconds);
  });
  const sum = days.reduce((a, b) => a + b, 0);
  el("weekTotal").textContent = sum ? duration(sum) : "";
  el("week").replaceChildren();
  if (!sum)
    emptyState(
      el("week"),
      "Nicio sesiune în ultimele 7 zile",
      "După prima sesiune vei vedea aici timpul de studiu pe zile.",
      "bars",
    );
  else
    days.forEach((sec, i) => {
      const column = document.createElement("div"),
        bar = document.createElement("i");
      const d = new Date(first);
      d.setDate(d.getDate() + i);
      bar.style.height = (120 * sec) / Math.max(1, ...days) + "px";
      column.title = d.toLocaleDateString("ro-RO") + " · " + duration(sec);
      column.append(
        Math.round(sec / 60) + "m",
        bar,
        d.toLocaleDateString("ro-RO", { weekday: "short" }),
      );
      el("week").append(column);
    });
  el("subjects").replaceChildren();
  if (!subjects.size)
    emptyState(
      el("subjects"),
      "Nicio materie studiată azi",
      "Salvează o sesiune cu numele materiei pentru a vedea timpul alocat.",
      "circle",
    );
  for (const [name, sec] of [...subjects].sort((a, b) => b[1] - a[1])) {
    const row = document.createElement("div");
    row.innerHTML =
      '<div class="line"><span></span><b></b></div><div class="track"><i></i></div>';
    row.querySelector("span").textContent = name;
    row.querySelector("b").textContent = duration(sec);
    row.querySelector("i").style.width = (100 * sec) / (days[6] || 1) + "%";
    el("subjects").append(row);
  }
}

async function renderHeatmap() {
  try {
    const heatmap = document.getElementById("studyHeatmap");
    heatmap.innerHTML = "";

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const twelveWeeksAgo = new Date(today);
    twelveWeeksAgo.setDate(twelveWeeksAgo.getDate() - 83);

    const sessions = await getDocs(
      query(
        collection(db, "studySessions"),
        where("userId", "==", currentUser.uid),
        where("createdAt", ">=", twelveWeeksAgo),
        where(
          "createdAt",
          "<",
          new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1),
        ),
      ),
    );

    const sessionsByDate = {};
    sessions.forEach((doc) => {
      const sessionDate = doc.data().createdAt.toDate();
      const dateKey = localDay(sessionDate); // YYYY-MM-DD
      sessionsByDate[dateKey] =
        (sessionsByDate[dateKey] || 0) + (doc.data().seconds || 0);
    });

    el("heatHint").hidden = Object.values(sessionsByDate).some(
      (value) => value > 0,
    );
    for (let week = 0; week < 12; week++) {
      const weekDiv = document.createElement("div");
      weekDiv.style.display = "block";

      for (let day = 0; day < 7; day++) {
        const date = new Date(today);
        date.setDate(date.getDate() - (12 - week) * 7 + day + 1);
        const dateKey = localDay(date);
        const minutes = Math.floor((sessionsByDate[dateKey] || 0) / 60);

        const dayDiv = document.createElement("div");
        dayDiv.className = "heatmap-day";
        dayDiv.title =
          date.toLocaleDateString("ro-RO") + " · " + minutes + " min";

        let intensity;
        if (minutes === 0) intensity = 0;
        else if (minutes < 30) intensity = 1;
        else if (minutes < 60) intensity = 2;
        else if (minutes < 120) intensity = 3;
        else intensity = 4;

        dayDiv.style.backgroundColor = !minutes
          ? "#35364c"
          : `rgba(110, 231, 197, ${0.2 + intensity * 0.2})`;
        dayDiv.setAttribute(
          "data-tooltip",
          `${date.toLocaleDateString("ro-RO")}: ${minutes} minute`,
        );

        weekDiv.appendChild(dayDiv);
      }
      heatmap.appendChild(weekDiv);
    }
  } catch (error) {
    console.error("Error rendering heatmap:", error);
  }
}

async function getTotalStudyTime() {
  const sessionsQuery = query(
    collection(db, "studySessions"),
    where("userId", "==", currentUser.uid),
  );

  const snapshot = await getDocs(sessionsQuery);

  let totalStudyTime = 0;

  snapshot.forEach((doc) => {
    const data = doc.data();
    const sessionDuration = parseInt(data.seconds);
    totalStudyTime += sessionDuration;
  });

  return totalStudyTime;
}

async function getXp() {
  const totalStudyTime = await getTotalStudyTime();
  const xp = Math.floor(totalStudyTime / 600); // 10 minute= 1xp
  return xp;
}

async function displayXp() {
  const xpElement = document.getElementById("xp");
  const xp = await getXp();
  getBadges(xp);
  xpElement.textContent = xp + " XP";
  await storeXp(xp);
}

async function storeXp(getXpValue) {
  const xp = isNaN(getXpValue) ? 0 : getXpValue;

  const prevXp = query(
    collection(db, "xp"),
    where("userId", "==", currentUser.uid),
  );

  const snapshot = await getDocs(prevXp);

  if (snapshot.empty) {
    await addDoc(collection(db, "xp"), {
      userId: currentUser.uid,
      xp: xp,
    });
  } else {
    const docRef = snapshot.docs[0].ref;
    await updateDoc(docRef, {
      xp: xp,
    });
  }
}

async function updateStudyStreak() {
  if ((await getTodayStudyTime()) < 1200) return;
  const snapshot = await getDocs(
    query(
      collection(db, "studyStreak"),
      where("userId", "==", currentUser.uid),
    ),
  );
  const existing = snapshot.docs[0];
  const changes = nextStreak(existing?.data());
  if (!changes) return;
  if (existing) await updateDoc(existing.ref, changes);
  else
    await addDoc(collection(db, "studyStreak"), {
      userId: currentUser.uid,
      ...changes,
    });
}

async function displayStreak() {
  const displayStr = document.getElementById("streak");
  const message = document.getElementById("streakWarning");
  message.textContent = "";
  const today = localDay();
  const yesterday = localDay(new Date(), -1);

  const streakData = query(
    collection(db, "studyStreak"),
    where("userId", "==", currentUser.uid),
  );

  const snapshot = await getDocs(streakData);

  let streak = 0;
  if (!snapshot.empty) {
    const data = snapshot.docs[0].data();

    if (data.lastDate === today) {
      streak = data.currentStreak;
    } else if (data.lastDate === yesterday) {
      streak = data.currentStreak;
      message.innerHTML =
        "Studiază minim 20 de minute azi pentru a menține streak-ul. Dacă nu reușești să înregistrezi azi o sesiune, streak-ul tău se va reseta.";
    }
  }

  displayStr.textContent =
    streak + (streak === 1 ? " zi" : " zile") + " la rând";
}
function getBadges(xp) {
  el("badgeHint").hidden = xp >= 3;
  const xp3 = document.getElementById("xp3");
  const xp10 = document.getElementById("xp10");
  const xp30 = document.getElementById("xp30");
  const xp60 = document.getElementById("xp60");
  const xp100 = document.getElementById("xp100");
  const xp200 = document.getElementById("xp200");

  if (xp3 && xp >= 3) xp3.style.opacity = 1;
  if (xp10 && xp >= 10) xp10.style.opacity = 1;
  if (xp30 && xp >= 30) xp30.style.opacity = 1;
  if (xp60 && xp >= 60) xp60.style.opacity = 1;
  if (xp100 && xp >= 100) xp100.style.opacity = 1;
  if (xp200 && xp >= 200) xp200.style.opacity = 1;
}

async function addSession() {
  const sessionFormAdd = document.getElementById("addSession");

  sessionFormAdd.addEventListener("submit", async (e) => {
    e.preventDefault();

    const materie = document.getElementById("materie").value.trim();
    const titlu = document.getElementById("titlu").value.trim();
    const seconds = parseInt(document.getElementById("durata").value) * 60;
    const description = document.getElementById("descriere").value.trim();

    try {
      await addDoc(collection(db, "studySessions"), {
        createdAt: new Date(),
        description: description,
        seconds: seconds,
        tag: materie,
        title: titlu,
        userId: currentUser.uid,
      });

      sessionFormAdd.reset();

      await refreshActivity();

      alert("Sesiune de studiu adăugată cu succes!");
    } catch (error) {
      console.error("Eroare:", error);
      alert("Nu am reușit să adăugăm sesiunea, încearcă din nou");
    }
  });
}

function filterPlans() {
  const term = document
    .getElementById("searchPlan")
    .value.trim()
    .toLocaleLowerCase("ro");
  document.querySelectorAll("#displayHistory dt").forEach((row) => {
    row.hidden = !row.textContent.toLocaleLowerCase("ro").includes(term);
    row.nextElementSibling.hidden = row.hidden;
  });
  el("noMatches").hidden =
    !term ||
    !document.querySelector("#displayHistory dt") ||
    !!document.querySelector("#displayHistory dt:not([hidden])");
}
document.getElementById("searchForm").onsubmit = (event) => {
  event.preventDefault();
  filterPlans();
};
document.getElementById("searchPlan").oninput = filterPlans;

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    return (window.location.href = "/auth/login.html");
  }

  currentUser = user;
  logoutBtn.addEventListener("click", async () => {
    try {
      await signOut(auth);
      window.location.href = "auth/login.html";
    } catch (err) {
      console.error("Eroare la deconectare:", err);
      alert("Eroare la deconectare: " + err.message);
    }
  });
  initPlansForm();
  initTimerLogic();
  addSession();

  try {
    let userSnap = await getDoc(doc(db, "users", user.uid));
    if (!userSnap.exists()) {
      const legacy = await getDocs(
        query(
          collection(db, "users"),
          where("userId", "==", user.uid),
          limit(1),
        ),
      );
      userSnap = legacy.docs[0] ?? userSnap;
    }
    const userData = await getDoc(doc(db, "userData", user.uid));
    if (userSnap.exists()) {
      const { name = "Utilizator", username = "" } = userSnap.data();
      greetingElement.textContent = `Bună, ${name.split(" ")[0]}!`;
    } else {
      greetingElement.textContent = "Bine ai venit!";
    }

    if (!userData.exists()) {
      await getDataFromUser();
    }

    const panels = [
      displayPlansHistory,
      displaySessionsHistory,
      updateProgressChart,
      loadTagSuggestions,
      loadTitleSuggestions,

      drawWeeklyChart,
      renderHeatmap,
      displayXp,
      displayStreak,
    ];
    const results = await Promise.allSettled(
      panels.map(async (panel) => panel()),
    );
    if (results.some((result) => result.status === "rejected")) showFailure();
  } catch (error) {
    console.error(error);
    showFailure();
  }

  hideLoader();
});
