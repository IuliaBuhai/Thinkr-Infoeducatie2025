import { showFailure } from "/ui/common.js";
import { auth, db } from "/auth/firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.1/firebase-auth.js";
import {
  collection,
  query,
  where,
  orderBy,
  getDocs,
  limit,
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    return (window.location.href = "/auth/login.html");
  }
  try {
    document.querySelector('[data-view="ranking"]').addEventListener(
      "click",
      async () => {
        const board = document.getElementById("leaderboard");
        board.textContent = "Se încarcă…";
        try {
          await getTop15();
        } catch {
          board.textContent = "Clasamentul nu este disponibil momentan.";
        }
      },
      { once: true },
    );
  } catch (error) {
    console.error(error);
    showFailure();
  } finally {
    hideLoader();
  }
});

async function getTop15() {
  const sessionQuery = query(
    collection(db, "xp"),
    where("xp", ">", 0),
    orderBy("xp", "desc"),
    limit(15),
  );

  const snapshot = await getDocs(sessionQuery);

  const leaderboard = document.getElementById("leaderboard");
  leaderboard.innerHTML = "";
  if (snapshot.empty) {
    leaderboard.textContent = "Niciun rezultat disponibil încă.";
    return;
  }

  const headerRow = document.createElement("tr");
  ["Nr.", "Nume", "XP", "Streak"].forEach((text) => {
    const th = document.createElement("th");
    th.textContent = text;
    headerRow.appendChild(th);
  });
  leaderboard.appendChild(headerRow);

  for (let i = 0; i < snapshot.docs.length; i++) {
    const docData = snapshot.docs[i].data();
    const tr = document.createElement("tr");

    const rankTd = document.createElement("td");
    rankTd.textContent = i + 1;
    tr.appendChild(rankTd);

    const nameTd = document.createElement("td");
    const userName = await getUserName(docData.userId);
    nameTd.textContent = userName;
    tr.appendChild(nameTd);

    const xpTd = document.createElement("td");
    xpTd.textContent = docData.xp;
    tr.appendChild(xpTd);

    const streakTd = document.createElement("td");
    const streak = await getStreak(docData.userId);
    streakTd.textContent = streak;
    tr.appendChild(streakTd);

    leaderboard.appendChild(tr);
  }
}

async function getUserName(userId) {
  const sessionQuery = query(
    collection(db, "users"),
    where("userId", "==", userId),
    limit(1),
  );

  const snapshot = await getDocs(sessionQuery);

  if (snapshot.empty) {
    return "Neidentificat";
  }

  return snapshot.docs[0].data().name;
}

async function getStreak(userId) {
  const streakQuery = query(
    collection(db, "studyStreak"),
    where("userId", "==", userId),
    limit(1),
  );
  const snapshot = await getDocs(streakQuery);

  if (snapshot.empty) {
    return 0;
  } else {
    const data = snapshot.docs[0].data();
    return data.currentStreak;
  }
}

function hideLoader() {
  const loader = document.getElementById("loader");
  if (!loader) return;

  loader.classList.add("hide");

  setTimeout(() => {
    loader.remove();
  }, 600);
}
