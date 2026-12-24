import { auth, db } from "/auth/firebase.js";

import { createUserWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.12.1/firebase-auth.js";

import {
  doc,
  setDoc,
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-firestore.js";

document.getElementById("signupForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  const username = document.getElementById("username").value.trim();
  const name = document.getElementById("name").value.trim();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  try {
    const userCredential = await createUserWithEmailAndPassword(
      auth,
      email,
      password,
    );
    const user = userCredential.user;

    await setDoc(doc(db, "users", user.uid), {
      userId: user.uid,
      username,
      name,
      email,
      createdAt: new Date(),
    });

    window.location.href = "/dashboard.html";
  } catch (error) {
    console.error("Signup error:", error);
    document.getElementById("feedback").textContent = auth.currentUser
      ? "Cont creat. Profilul nu a putut fi salvat. Continuă prin autentificare."
      : "Verifică adresa și folosește o parolă de minimum 6 caractere.";
  }
});
