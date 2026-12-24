import {
  showFailure,
  requestAI,
  escapeText,
  resourceLink,
} from "/ui/common.js";
import { auth, db } from "/auth/firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.1/firebase-auth.js";
import {
  addDoc,
  collection,
  query,
  where,
  getDocs,
  updateDoc,
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";

let currentUser;

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    return (window.location.href = "/auth/login.html");
  }

  try {
    currentUser = user;

    await initPrefForm();
    await initPlanForm();
    await loadExistingPlan();
  } catch (error) {
    console.error(error);
    showFailure();
  } finally {
    hideLoader();
  }
});

async function averageStudySessions() {
  const sessionsQuery = query(
    collection(db, "studySessions"),
    where("userId", "==", currentUser.uid),
    where("seconds", ">=", 60),
  );

  let secondsSum = 0;
  let count = 0;
  const snapshot = await getDocs(sessionsQuery);

  snapshot.forEach((doc) => {
    const data = doc.data();
    secondsSum += Number(data.seconds);
    count++;
  });

  const avgMinutes = secondsSum / count / 60;
  return avgMinutes || 30;
}

async function getLearnerType() {
  const resultQuery = query(
    collection(db, "testResults"),
    where("userId", "==", currentUser.uid),
  );
  const snapshot = await getDocs(resultQuery);

  if (snapshot.empty) {
    return "Vizual";
  }

  const result = snapshot.docs[0].data().results;
  const maxScore = Math.max(
    result["Auditiv"],
    result["Vizual"],
    result["Tactil"],
  );
  return Object.keys(result).find((key) => result[key] === maxScore);
}

function renderStudyPlan(planData) {
  const container = document.getElementById("studyPlanContainer");
  container.innerHTML = "";

  planData.plan.forEach((dayPlan) => {
    const dayDiv = document.createElement("div");
    dayDiv.classList.add("day-plan");

    const dayTitle = document.createElement("h3");
    dayTitle.textContent = dayPlan.day;
    dayDiv.appendChild(dayTitle);

    dayPlan.tasks.forEach((task) => {
      const taskDiv = document.createElement("div");
      taskDiv.classList.add("task");

      const title = document.createElement("h4");
      title.textContent = task.title;
      taskDiv.appendChild(title);

      const desc = document.createElement("p");
      desc.textContent = task.description;
      taskDiv.appendChild(desc);

      const duration = document.createElement("p");
      duration.innerHTML = `<strong>Durată:</strong> ${escapeText(task.duration)} minute`;
      taskDiv.appendChild(duration);

      const resources = document.createElement("div");
      const webResources = Array.isArray(task.resources?.web)
        ? task.resources.web
        : [];

      const bookResources = Array.isArray(task.resources?.books)
        ? task.resources.books
        : [];

      const webLinks = webResources
        .map(resourceLink)
        .filter(Boolean)
        .join(", ");

      const bookList = bookResources.join(", ");

      resources.innerHTML = `
        <p><strong>Web:</strong> ${webLinks || "—"}</p>
        <p><strong>Cărți:</strong> ${escapeText(bookList) || "—"}</p>
      `;
      taskDiv.appendChild(resources);

      dayDiv.appendChild(taskDiv);
    });

    container.appendChild(dayDiv);
  });

  const calendar = document.getElementById("calendar");
  calendar.replaceChildren();
  const tasks = planData.plan.flatMap((day) => day.tasks);
  document.getElementById("summary").textContent =
    tasks.length +
    " activități · " +
    tasks.reduce((total, t) => total + Number(t.duration), 0) +
    " min";
  planData.plan.forEach(({ day, tasks }, index) => {
    const row = document.createElement("section");
    row.className = "day";
    const name = document.createElement("b");
    name.textContent = day;
    const list = document.createElement("div");
    if (!tasks.length) {
      list.textContent = "Zi liberă";
      container.children[index].append("Zi liberă");
    }
    for (const task of tasks) {
      const button = document.createElement("button");
      button.textContent = task.title + " · " + task.duration + " min";
      button.onclick = () => {
        for (const field of ["Title", "Description", "Duration"])
          document.getElementById("modal" + field).textContent =
            task[field.toLowerCase()];
        const { web, books } = task.resources || {};
        document.getElementById("modalWeb").innerHTML =
          (Array.isArray(web) &&
            web.map(resourceLink).filter(Boolean).join(", ")) ||
          "—";
        document.getElementById("modalBooks").textContent =
          (Array.isArray(books) && books.join(", ")) || "—";
        document.getElementById("taskModal").showModal();
      };
      list.append(button);
    }
    row.append(name, list);
    calendar.append(row);
  });
}
document.getElementById("closeModal").onclick = () =>
  document.getElementById("taskModal").close();
const status = document.getElementById("planStatus");
async function initPrefForm() {
  const prefQuery = query(
    collection(db, "preferences"),
    where("userId", "==", currentUser.uid),
  );
  const snapshot = await getDocs(prefQuery);

  if (!snapshot.empty) return;

  const form = document.getElementById("prefForm");
  form.style.display = "grid";
  document.getElementById("planForm").hidden = true;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const age = document.getElementById("age").value.trim();
    const preferedTime = document.getElementById("preferedTime").value.trim();
    const avgStudy = await averageStudySessions();
    const learnerType = await getLearnerType();

    await addDoc(collection(db, "preferences"), {
      userId: currentUser.uid,
      age: age,
      avgStudySession: avgStudy,
      preferedTime: preferedTime,
      learnerType: learnerType,
    });

    form.style.display = "none";
    document.getElementById("planForm").hidden = false;
    document.getElementById("planTasks").focus();
  });
}

async function loadExistingPlan() {
  document.getElementById("calendar").innerHTML =
    "<p>Se încarcă planul tău...</p>";
  const planQuery = query(
    collection(db, "weekPlan"),
    where("userId", "==", currentUser.uid),
  );
  const snapshot = await getDocs(planQuery);

  if (!snapshot.empty) {
    const existingData = snapshot.docs[0].data().plan;
    renderStudyPlan(existingData);
  } else {
    document.getElementById("calendar").innerHTML =
      "<p>Nu ai încă un plan. Adaugă activități pentru a completa săptămâna.</p>";
    document.getElementById("studyPlanContainer").innerHTML =
      "<p>Activitățile și resursele tale vor apărea aici.</p>";
    for (let i = 0; i < 7; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const row = document.createElement("div");
      row.className = "day";
      const label = document.createElement("b");
      label.textContent = d.toLocaleDateString("ro-RO", {
        weekday: "long",
        day: "numeric",
        month: "short",
      });
      row.append(label, "—");
      document.getElementById("calendar").append(row);
    }
  }
}

async function initPlanForm() {
  const form = document.getElementById("planForm");

  form.addEventListener("submit", async (e) => {
    status.textContent = "Se generează planul…";
    document.getElementById("generatePlanButton").disabled = true;
    e.preventDefault();

    try {
      const taskInput = document.getElementById("planTasks").value.trim();
      const avgStudy = await averageStudySessions();
      const learnerType = await getLearnerType();

      const prefQuery = query(
        collection(db, "preferences"),
        where("userId", "==", currentUser.uid),
      );
      const snapshot = await getDocs(prefQuery);

      if (snapshot.empty) {
        throw new Error("Mai întâi completează preferințele.");
      }

      const age = snapshot.docs[0].data().age;

      const response = await requestAI(
        "/.netlify/functions/generatePersonalisedPlans",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            age: age,
            preferedTime: snapshot.docs[0].data().preferedTime,
            tasks: taskInput,
            avgStudyTime: avgStudy,
            learnerType: learnerType,
          }),
        },
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error);
      } else {
        const data = await response.json();

        const planQuery = query(
          collection(db, "weekPlan"),
          where("userId", "==", currentUser.uid),
        );

        const snapshot = await getDocs(planQuery);

        if (snapshot.empty) {
          await addDoc(collection(db, "weekPlan"), {
            userId: currentUser.uid,
            plan: data,
            createdAt: new Date(),
          });
        } else {
          const docRef = snapshot.docs[0].ref;
          await updateDoc(docRef, {
            plan: data,
            updatedAt: new Date(),
          });
        }

        renderStudyPlan(data);
        status.textContent = "Plan salvat.";
      }
    } catch (error) {
      status.textContent = error.message || "Nu am putut genera planul.";
    } finally {
      document.getElementById("generatePlanButton").disabled = false;
    }
  });
}

function hideLoader() {
  const loader = document.getElementById("loader");
  if (!loader) return;

  loader.classList.add("hide");

  setTimeout(() => {
    loader.remove();
  }, 600);
}
