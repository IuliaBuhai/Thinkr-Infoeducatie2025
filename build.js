import { cpSync, mkdirSync, rmSync } from "node:fs";
const assets = [
  "index.html",
  "dashboard.html",
  "styles.css",
  "dashboard.js",
  "ui",
  "auth",
  "plans",
  "articles",
  "tests",
  "learning",
  "badge",
  "logo.png",
  "logo1.png",
  "xp.png",
  "streak.png",
];
rmSync("dist", { recursive: true, force: true });
mkdirSync("dist");
for (const asset of assets) cpSync(asset, "dist/" + asset, { recursive: true });

// The portable preview has no sign-in routes and makes no service calls.
import { readFileSync, writeFileSync } from "node:fs";
const read = (path) => readFileSync(path, "utf8");
const theme = read("ui/glass.css").replace(/url\(([^)]+)\)/g, (_, path) => {
  const type = path.endsWith(".svg") ? "image/svg+xml" : "font/woff2";
  return (
    "url(data:" +
    type +
    ";base64," +
    readFileSync("ui/" + path).toString("base64") +
    ")"
  );
});
const demo = read("index.html")
  .replace(
    '<link rel="stylesheet" href="/ui/glass.css" />',
    () => "<style>" + theme + "</style>",
  )
  .replace(
    '<link rel="stylesheet" href="ui/home.css" />',
    () => "<style>" + read("ui/home.css") + "</style>",
  )
  .replace('<script defer src="ui/demo.js"></script>', "")
  .replace(
    "</body>",
    () => "<script>" + read("ui/demo.js") + "</script></body>",
  )
  .replace('href="./"', 'href="#demo"')
  .replace(
    'href="/auth/login.html">Autentificare →',
    'href="#demo">Demo offline',
  )
  .replace(
    'href="/auth/signup.html">Creează un cont →',
    'href="#demo">Începe sesiunea →',
  )
  .replace(/<a id="try".*?<\/a>/s, "")
  .replace(/<details>\s*<summary>Cum obțin[\s\S]*?<\/section>/, "</section>");
if (demo.includes("/auth/"))
  throw new Error("Offline preview has an account link");
writeFileSync("dist/ThinkR-Demo.html", demo);
