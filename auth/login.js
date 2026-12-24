import { auth } from "./firebase.js";
import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.12.1/firebase-auth.js";

onAuthStateChanged(auth, (user) => {
  if (user) location.replace("/dashboard.html");
});
document.getElementById("loginForm").onsubmit = async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector("button");
  submit.disabled = true;
  try {
    await signInWithEmailAndPassword(
      auth,
      form.elements.email.value.trim(),
      form.elements.password.value,
    );
  } catch {
    document.getElementById("feedback").textContent =
      "Autentificarea a eșuat. Verifică adresa, parola și conexiunea.";
  } finally {
    submit.disabled = false;
  }
};
