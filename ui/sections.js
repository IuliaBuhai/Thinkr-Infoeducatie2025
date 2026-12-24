import { auth } from "/auth/firebase.js";
import { signOut } from "https://www.gstatic.com/firebasejs/10.12.1/firebase-auth.js";
const menu = document.querySelector("#menu");
menu.onclick = () =>
  menu.setAttribute(
    "aria-expanded",
    menu.getAttribute("aria-expanded") !== "true",
  );
document.querySelector("#logoutBtn").onclick = async () => {
  await signOut(auth);
  location.assign("/auth/login.html");
};
const search = document.querySelector("#findGuide");
const switches = document.querySelectorAll("[data-view]");
switches.forEach(
  (tab) =>
    (tab.onclick = () => {
      switches.forEach((btn) => {
        btn.setAttribute("aria-pressed", btn === tab);
        document.getElementById(btn.dataset.view).hidden = btn !== tab;
      });
      if (search) search.hidden = tab.dataset.view !== "library";
    }),
);
if (search) {
  const normalize = (value) =>
    value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  search.oninput = () => {
    document
      .querySelectorAll(".guide")
      .forEach(
        (item) =>
          (item.hidden = !normalize(item.textContent).includes(
            normalize(search.value),
          )),
      );
    document.querySelector("#noGuide").hidden = !!document.querySelector(
      ".guide:not([hidden])",
    );
  };
}
