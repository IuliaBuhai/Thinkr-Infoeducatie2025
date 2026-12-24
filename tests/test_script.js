import {
  showFailure,
  requestAI,
  escapeText,
  lessonContent,
} from "/ui/common.js";
import { auth, db } from "/auth/firebase.js";
import {
  onAuthStateChanged,
  signOut,
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-auth.js";
import {
  addDoc,
  collection,
  query,
  getDocs,
  where,
  limit,
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";

let currentUser = null;
document
  .getElementById("loadAllLecturesBtn")
  .addEventListener("click", loadAllLecturesComplete);

onAuthStateChanged(auth, async (user) => {
  if (!user) return (window.location.href = "/auth/login.html");
  try {
    currentUser = user;
    initTestForm();

    await displayTestResultHistory();
    await loadAllLectures();
  } catch (error) {
    console.error(error);
    showFailure();
  } finally {
    hideLoader();
  }
});
function initTestForm() {
  const form = document.getElementById("generateTest");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const grade = document.getElementById("clasa").value;
    const subject = document.getElementById("materie").value;
    const testTitle = document.getElementById("titlu").value;
    const details = document.getElementById("detalii").value;
    const formData = {
      grade,
      subject,
      testTitle,
      details,
    };

    const submit = form.querySelector("button");
    submit.disabled = true;
    submit.textContent = "Se generează…";
    form.setAttribute("aria-busy", "true");
    try {
      const res = await requestAI("/.netlify/functions/generateTests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Eroare la generare test");

      await addDoc(collection(db, "generatedTests"), {
        ...formData,
        userId: currentUser.uid,
        createdAt: new Date(),
        test: result,
        title: result.title,
      });

      await takeTest(result.title, result.questions);
    } catch (err) {
      alert(err.message);
    } finally {
      submit.disabled = false;
      submit.textContent = "Generează testul →";
      form.removeAttribute("aria-busy");
    }
  });
}

async function takeTest(title, questions) {
  const takeTestDiv = document.querySelector(".takeTest");
  takeTestDiv.innerHTML = `
          <div class="test-header">
            <h2 class="test-title">${escapeText(title)}</h2>
            </div>
            <button class="close-test" onclick="document.querySelector('.takeTest').style.display='none'">×</button>
          
          <form id="testForm"></form>
          <div class="test-results" id="testResults"></div>
        `;

  const form = document.getElementById("testForm");

  questions.forEach((question, index) => {
    const qBlock = document.createElement("div");
    qBlock.className = "question-block";
    qBlock.dataset.index = index;

    const qText = document.createElement("p");
    qText.className = "test-question";
    qText.dataset.number = `Q${index + 1}.`;
    qText.textContent = question.question;
    qBlock.appendChild(qText);

    const answerGroup = document.createElement("div");
    answerGroup.className = "test-options";

    question.options.forEach((opt, optIndex) => {
      const label = document.createElement("label");
      label.className = "test-label";

      const input = document.createElement("input");
      input.type = "radio";
      input.name = `question-${index}`;
      input.value = optIndex;
      input.id = `q${index}-opt${optIndex}`;

      const span = document.createElement("span");
      span.textContent = opt;

      label.appendChild(input);
      label.appendChild(span);
      answerGroup.appendChild(label);
    });

    const explanation = document.createElement("div");
    explanation.className = "test-explanation";
    explanation.innerHTML = `
            <strong>Explicație:</strong> ${escapeText(question.explanation)}
            <div class="correct-answer-message" style="display: none; margin-top: 0.5rem; color: var(--success);">
              <strong>Răspuns corect:</strong> <span class="correct-answer-text"></span>
            </div>
          `;

    qBlock.appendChild(answerGroup);
    qBlock.appendChild(explanation);
    form.appendChild(qBlock);
  });

  const submitBtn = document.createElement("button");
  submitBtn.type = "submit";
  submitBtn.className = "test-submit-btn";
  submitBtn.textContent = "Trimite testul";
  form.appendChild(submitBtn);

  takeTestDiv.style.display = "block";
  takeTestDiv.scrollTop = 0;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    submitBtn.disabled = true;
    form.querySelectorAll("input").forEach((input) => (input.disabled = true));
    let correct = 0;
    const totalQuestions = questions.length;
    let wrongAnswers = [];

    questions.forEach((question, index) => {
      const qBlock = form.querySelector(
        `.question-block[data-index="${index}"]`,
      );
      if (!qBlock) return;

      const selected = form.querySelector(
        `input[name="question-${index}"]:checked`,
      );
      const explanation = qBlock.querySelector(".test-explanation");
      const correctMessage = qBlock.querySelector(".correct-answer-message");
      const correctAnswerText = qBlock.querySelector(".correct-answer-text");
      const labels = qBlock.querySelectorAll(".test-label");

      if (explanation) explanation.style.display = "block";

      if (correctAnswerText) {
        correctAnswerText.textContent = question.options[question.correctIndex];
      }

      if (selected) {
        const answerIndex = parseInt(selected.value, 10);
        const selectedLabel = selected.closest(".test-label");
        const correctLabel = labels[question.correctIndex];

        if (answerIndex === question.correctIndex) {
          if (selectedLabel) selectedLabel.classList.add("correct-answer");
          correct++;
        } else {
          if (selectedLabel) selectedLabel.classList.add("incorrect-answer");
          if (correctLabel) correctLabel.classList.add("correct-answer");
          if (correctMessage) correctMessage.style.display = "block";

          wrongAnswers.push({
            question: question.question,
            yourAnswer: question.options[answerIndex],
            correctAnswer: question.options[question.correctIndex],
            explanation: question.explanation,
          });
        }
      } else {
        const correctLabel = labels[question.correctIndex];
        if (correctLabel) correctLabel.classList.add("correct-answer");
        if (correctMessage) correctMessage.style.display = "block";
        qBlock.style.borderColor = "var(--warning)";

        wrongAnswers.push({
          question: question.question,
          yourAnswer: "Niciun răspuns selectat",
          correctAnswer: question.options[question.correctIndex],
          explanation: question.explanation,
        });
      }
    });

    const percentage = Math.round((correct / totalQuestions) * 100);
    let feedback = "";

    let saved = true;
    try {
      await addDoc(collection(db, "results"), {
        userId: currentUser.uid,
        result: percentage,
        testTitle: title,
        createdAt: new Date(),
        questions: questions,
      });
    } catch {
      saved = false;
    }

    if (percentage >= 90) {
      feedback = "Excelent! Ai o înțelegere foarte bună a acestui subiect.";
    } else if (percentage >= 70) {
      feedback =
        "Bun! Dar mai sunt câteva lucruri pe care ar trebui să le revezi.";
    } else if (percentage >= 50) {
      feedback = "Acceptabil. Ar fi bine să studiezi mai mult acest subiect.";
    } else {
      feedback =
        "Trebuie să mai lucrezi la acest subiect. Încearcă să revezi materialul.";
    }

    let wrongAnswersHtml = "";
    if (wrongAnswers.length > 0) {
      wrongAnswersHtml = `
              <div class="wrong-answers-summary" style="margin-top: 2rem; text-align: left;">
                <h3 style="color: var(--danger); margin-bottom: 1rem;">Întrebări greșite (${wrongAnswers.length}):</h3>
                ${wrongAnswers
                  .map(
                    (item, i) => `
                  <div class="wrong-answer" style="background: rgba(255, 107, 107, 0.1); padding: 1rem; border-radius: 8px; margin-bottom: 1rem; border-left: 3px solid var(--danger);">
                    <p><strong>Întrebare ${i + 1}:</strong> ${escapeText(item.question)}</p>
                    <p><strong>Răspunsul tău:</strong> <span style="color: var(--danger);">${escapeText(item.yourAnswer)}</span></p>
                    <p><strong>Răspuns corect:</strong> <span style="color: var(--success);">${escapeText(item.correctAnswer)}</span></p>
                    <p><strong>Explicație:</strong> ${escapeText(item.explanation)}</p>
                  </div>
                `,
                  )
                  .join("")}
              </div>
            `;
    }

    const resultsDiv = document.getElementById("testResults");
    resultsDiv.innerHTML = `
            <div class="test-score">Rezultatul tău</div>
            <div class="test-percentage">${percentage}%</div>
            <div class="test-feedback">${feedback}</div>
            <div>Ai răspuns corect la <strong>${correct}</strong> din <strong>${totalQuestions}</strong> întrebări.</div>
            ${wrongAnswersHtml}
          `;
    resultsDiv.style.display = "block";

    if (!saved) resultsDiv.prepend("Scorul nu a putut fi salvat.");
    else displayTestResultHistory().catch(showFailure);
    resultsDiv.scrollIntoView({ behavior: "smooth" });
  });
}

async function displayTestResultHistory() {
  const resultsDiv = document.getElementById("resultDisplay");
  resultsDiv.style.display = "block";
  resultsDiv.innerHTML = '<h3>Istoric teste</h3><div id="historyList"></div>';

  const historyList = document.getElementById("historyList");
  historyList.style.marginTop = "1rem";

  const testQuery = query(
    collection(db, "results"),
    where("userId", "==", currentUser.uid),
  );

  const snapshot = await getDocs(testQuery);

  if (snapshot.empty) {
    historyList.innerHTML = "<p>Nu există rezultate salvate.</p>";
    return;
  }

  snapshot.forEach((doc) => {
    const data = doc.data();

    const title = data.testTitle || data.title || "Test fără titlu";
    const score = data.result;
    const questions = data.questions;
    const resultId = doc.id;

    const item = document.createElement("div");
    item.className = "score-item";
    item.tabIndex = 0;
    item.setAttribute("role", "button");
    item.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        item.click();
      }
    };
    item.style.cursor = "pointer";
    item.style.border = "1px solid transparent";
    item.style.transition = "border-color 0.3s ease";
    item.innerHTML = `<strong>${escapeText(title)}</strong> — Scor: <span>${escapeText(score)}%</span>`;

    item.addEventListener(
      "mouseenter",
      () => (item.style.borderColor = "var(--accent-blue)"),
    );
    item.addEventListener(
      "mouseleave",
      () => (item.style.borderColor = "transparent"),
    );

    item.onclick = () => showTestResult(questions, title, score);

    historyList.appendChild(item);
  });
}

function showTestResult(questions, title, score) {
  const takeTestDiv = document.querySelector(".takeTest");
  takeTestDiv.innerHTML = `
    <div class="test-header">
      <h2 class="test-title">${escapeText(title)}</h2>
      </div>
      <div class = "generate-lesson-container" style="text-align: center; margin-top: 2rem;">
      <button id="goToLectureBtn">Creează o lecție pe baza testului</button>
    </div>
      <button class="close-test" onclick="document.querySelector('.takeTest').style.display='none'">×</button>
      
    <form id="testResultForm"></form>
    
    <div class="test-results" id="testResultDisplay"></div>
  `;
  const form = document.getElementById("testResultForm");

  questions.forEach((question, index) => {
    const qBlock = document.createElement("div");
    qBlock.className = "question-block";
    qBlock.dataset.index = index;

    const qText = document.createElement("p");
    qText.className = "test-question";
    qText.dataset.number = `Q${index + 1}.`;
    qText.textContent = question.question;
    qBlock.appendChild(qText);

    const answerGroup = document.createElement("div");
    answerGroup.className = "test-options";

    question.options.forEach((opt, optIndex) => {
      const label = document.createElement("label");
      label.className = "test-label";

      const input = document.createElement("input");
      input.type = "radio";
      input.name = `question-${index}`;
      input.value = optIndex;
      input.disabled = true;
      input.id = `result-q${index}-opt${optIndex}`;

      const span = document.createElement("span");
      span.textContent = opt;

      label.appendChild(input);
      label.appendChild(span);
      answerGroup.appendChild(label);

      if (optIndex === question.correctIndex) {
        label.classList.add("correct-answer");
      }
    });

    const explanation = document.createElement("div");
    explanation.className = "test-explanation";
    explanation.innerHTML = `<strong>Explicație:</strong> ${escapeText(question.explanation)}`;
    explanation.style.display = "block";
    qBlock.appendChild(answerGroup);
    qBlock.appendChild(explanation);
    form.appendChild(qBlock);
  });

  const resultDisplay = document.getElementById("testResultDisplay");
  resultDisplay.style.display = "block";
  resultDisplay.innerHTML = `
    
    <div class="test-score">Rezultatul tău</div>
    <div class="test-percentage">${escapeText(score)}%</div>
  `;

  const lectureButton = document.getElementById("goToLectureBtn");
  lectureButton.onclick = async () => {
    lectureButton.disabled = true;
    try {
      const lesson = await getLecture({ title, questions, score });
      if (lesson) {
        takeTestDiv.style.display = "none";
        displayFullLesson(title, lesson);
      }
    } finally {
      lectureButton.disabled = false;
    }
  };

  takeTestDiv.style.display = "block";
  takeTestDiv.scrollTop = 0;
  takeTestDiv.scrollIntoView({ behavior: "smooth" });
}

async function getLecture(data) {
  try {
    const res = await requestAI("/.netlify/functions/getLecture", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });

    const result = await res.json();
    if (!res.ok) throw new Error(result.error || "Eroare la generare lectie");

    await addDoc(collection(db, "lectures"), {
      lesson: result.content,
      userId: currentUser.uid,
      createdAt: new Date(),
      title: data.title,
    });

    const displayLessons = document.getElementById("lecturesDisplay");
    if (!displayLessons.children.length) displayLessons.replaceChildren();

    const h2 = document.createElement("h2");
    h2.textContent = data.title;
    h2.onclick = () => displayFullLesson(data.title, result.content);

    displayLessons.appendChild(h2);
    return result.content;
  } catch (err) {
    alert(err.message);
  }
}

function displayFullLesson(title, lessonHTML) {
  document.getElementById("lessonTitle").textContent = title;
  document
    .getElementById("lessonContent")
    .replaceChildren(lessonContent(lessonHTML));

  const modal = document.getElementById("lessonModal");
  modal.style.display = "block";
}
document.querySelector(".close-lesson").onclick = () => {
  document.getElementById("lessonModal").style.display = "none";
};

function loadAllLecturesComplete() {
  return loadAllLectures(true).catch(showFailure);
}

async function loadAllLectures(all = false) {
  const constraints = [where("userId", "==", currentUser.uid)];
  if (!all) constraints.push(limit(3));
  const snapshot = await getDocs(
    query(collection(db, "lectures"), ...constraints),
  );
  const displayLessons = document.getElementById("lecturesDisplay");
  displayLessons.textContent = snapshot.empty
    ? "Deschide un rezultat pentru a crea o lecție de recapitulare."
    : "";
  document.getElementById("loadAllLecturesBtn").hidden =
    all || snapshot.docs.length < 3;
  snapshot.forEach((doc) => {
    const { title, lesson } = doc.data();
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = title;
    button.onclick = () => displayFullLesson(title, lesson);
    displayLessons.appendChild(button);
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
