export async function requestAI(path, options) {
  const { auth } = await import("/auth/firebase.js");
  if (!auth.currentUser)
    throw new Error("Autentifică-te din nou pentru a folosi AI.");
  const token = await auth.currentUser.getIdToken();
  const response = await fetch(path, {
    ...options,
    headers: { ...options.headers, Authorization: "Bearer " + token },
  });
  if (!response.headers.get("content-type")?.includes("json")) {
    if (response.status === 404 || response.ok)
      throw new Error(
        "Funcția AI lipsește. Deschide aplicația prin Netlify sau Netlify Dev.",
      );
    if (response.status === 504)
      throw new Error("Netlify a oprit cererea. Încearcă o temă mai scurtă.");
    throw new Error("Serviciul AI nu este disponibil momentan.");
  }
  return response;
}
export function escapeText(value) {
  const node = document.createElement("span");
  node.textContent = String(value);
  return node.innerHTML;
}
export function resourceLink(value) {
  const a = document.createElement("a");
  try {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol)) return "";
    a.href = url.href;
    a.textContent = value;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    return a.outerHTML;
  } catch {
    return "";
  }
}
export function lessonContent(html) {
  const template = document.createElement("template");
  template.innerHTML = html;
  const allowed = new Set([
    "P",
    "UL",
    "OL",
    "LI",
    "STRONG",
    "EM",
    "H1",
    "H2",
    "H3",
    "BR",
    "PRE",
    "CODE",
    "B",
    "I",
  ]);
  for (const element of template.content.querySelectorAll("*")) {
    if (!allowed.has(element.tagName)) element.replaceWith(element.textContent);
    else
      for (const attr of [...element.attributes])
        element.removeAttribute(attr.name);
  }
  return template.content;
}
export function showFailure() {
  document.getElementById("loader")?.remove();
  const message = document.createElement("p");
  message.setAttribute("role", "alert");
  message.textContent =
    "Unele date nu au putut fi încărcate. Verifică conexiunea și reîncarcă pagina.";
  document.body.prepend(message);
}
