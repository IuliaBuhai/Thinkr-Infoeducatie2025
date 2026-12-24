import { showFailure } from "/ui/common.js";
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
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";

const learningTests = {
  Vizual: [
    {
      question:
        "Prefer să văd informațiile scrise pe tablă și să fie completate de materiale vizuale și lecturi atribuite.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question:
        "Îmi place să notez sau să iau notițe pentru revizuire vizuală.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question: "Mă descurc și îmi place să creez grafice și diagrame.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question: "Înțeleg ușor și urmez cu succes indicațiile de pe o hartă.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question:
        "Înțeleg mai bine un articol de știri citind despre el într-un ziar decât ascultând un raport la radio.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question:
        "Cred că cel mai bun mod de a-ți aminti ceva este să îți imaginezi acea informație în mintea ta.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question: "Sunt priceput în rezolvarea puzzle-urilor și labirinturilor.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question:
        "Prefer să obțin informații despre un subiect interesant citind despre el.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
  ],

  Auditiv: [
    {
      question:
        "Prefer să ascult explicații sau prelegeri pentru a înțelege mai bine materialul.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question: "Îmi place să învăț prin discuții sau dezbateri cu alții.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question:
        "Rețin mai ușor informațiile atunci când le aud, nu când le citesc.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question:
        "Îmi place să folosesc înregistrări audio sau podcasturi pentru a învăța.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question: "Îmi place să repet cu voce tare ceea ce trebuie să învăț.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question:
        "Ascult cu atenție tonul și inflexiunile atunci când cineva vorbește.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question: "Prefer să primesc instrucțiuni orale în locul celor scrise.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question:
        "Mă concentrez mai bine când învăț cu muzică de fundal sau sunete ambientale.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
  ],

  Tactil: [
    {
      question:
        "Prefer să folosesc postere, modele sau practică efectivă și alte activități în clasă.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question: "Îmi place să lucrez cu mâinile sau să fac lucruri.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question: "Îmi amintesc cel mai bine scriind lucrurile.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question: "Mă joc cu monede sau chei în buzunar.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question: "Mestec gumă, fumez sau iau gustări în timp ce studiez.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question: "Învăț ortografia cuvintelor „scriindu-le cu degetele” în aer.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question: "Țin obiecte în mâini în timpul perioadelor de învățare.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
    {
      question:
        "Nu am o problemă când vine vorba de contactul fizic cu alte persoane.",
      answers: [
        { text: "Des", score: 5 },
        { text: "Câteodată", score: 3 },
        { text: "Niciodată", score: 1 },
      ],
    },
  ],
};

const byId = (id) => document.getElementById(id);
const form = byId("learningStyleForm");
const questions = Object.entries(learningTests).flatMap(([kind, list]) =>
  list.map((q) => ({ ...q, kind })),
);
const answers = Array(questions.length).fill(null);
let current = 0;
function render() {
  const q = questions[current];
  byId("progress").max = questions.length;
  byId("progress").value = answers.filter((v) => v !== null).length;
  byId("counter").textContent =
    byId("progress").value + " din " + questions.length;
  byId("kind").textContent =
    "ÎNTREBAREA " + (current + 1) + " / " + questions.length;
  byId("prompt").textContent = q.question;
  byId("previous").disabled = !current;
  byId("next").textContent =
    current === questions.length - 1 ? "Salvează rezultatul" : "Continuă →";
  byId("options").replaceChildren();
  for (const a of q.answers) {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "option";
    input.required = true;
    input.checked = answers[current] === a.score;
    input.onchange = () => {
      answers[current] = a.score;
      updateProgress();
    };
    label.append(input, a.text);
    byId("options").append(label);
  }
  updateProgress();
}
function updateProgress() {
  const count = answers.filter((v) => v !== null).length;
  byId("progress").value = count;
  byId("counter").textContent = count + " din " + questions.length;
  byId("steps").replaceChildren();
  for (const kind of Object.keys(learningTests)) {
    const row = document.createElement("div");
    row.className = "row";
    const done = questions.filter(
      (q, i) => q.kind === kind && answers[i] !== null,
    ).length;
    const value = document.createElement("b");
    value.textContent = done + " / " + learningTests[kind].length;
    row.append(kind, value);
    byId("steps").append(row);
  }
}
function result(scores) {
  form.hidden = true;
  byId("counter").textContent = "Finalizat";
  byId("progress").value = questions.length;
  byId("steps").replaceChildren();
  document.querySelector(".survey aside p").textContent =
    "Rezultatul reflectă preferințele tale actuale. Încearcă și alte metode.";
  const output = byId("resultDisplay");
  output.innerHTML = "<small>REZULTAT</small><h2>Preferințele tale</h2>";
  const tips = {
    Vizual: "Desenează o schemă a ideilor principale.",
    Auditiv: "Explică lecția cu voce tare.",
    Tactil: "Aplică noțiunile într-un exercițiu practic.",
  };
  for (const kind of Object.keys(tips).sort((a, b) => scores[b] - scores[a])) {
    const row = document.createElement("div");
    row.className = "score-item";
    const title = document.createElement("strong");
    title.textContent = kind + " · " + scores[kind] + " puncte";
    row.append(title, document.createElement("br"), tips[kind]);
    output.append(row);
  }
}
byId("previous").onclick = () => {
  if (current > 0) {
    current--;
    render();
  }
};
onAuthStateChanged(auth, async (user) => {
  if (!user) return location.replace("/auth/login.html");
  try {
    const snapshot = await getDocs(
      query(collection(db, "testResults"), where("userId", "==", user.uid)),
    );
    if (!snapshot.empty) return result(snapshot.docs[0].data().results);
    render();
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (current < questions.length - 1) {
        current++;
        render();
        return;
      }
      const results = { Vizual: 0, Auditiv: 0, Tactil: 0 };
      questions.forEach((q, i) => (results[q.kind] += answers[i]));
      form.inert = true;
      try {
        await addDoc(collection(db, "testResults"), {
          userId: user.uid,
          timestamp: new Date().toISOString(),
          results,
        });
        result(results);
      } catch {
        byId("resultDisplay").textContent =
          "Nu am putut salva. Încearcă din nou.";
      } finally {
        form.inert = false;
      }
    };
  } catch {
    showFailure();
  } finally {
    byId("loader")?.remove();
  }
});
