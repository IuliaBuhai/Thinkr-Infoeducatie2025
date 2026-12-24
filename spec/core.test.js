import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { validResult } from "../netlify/lib/ai.js";

for (const name of readdirSync("netlify/functions")) {
  const { handler } = await import("../netlify/functions/" + name);
  test(name + " rejects GET and unauthenticated POST", async () => {
    assert.equal((await handler({ httpMethod: "GET" })).statusCode, 405);
    assert.equal((await handler({ httpMethod: "POST" })).statusCode, 401);
    assert.equal(
      (
        await handler({
          httpMethod: "POST",
          headers: { authorization: "Bearer invalid" },
        })
      ).statusCode,
      401,
    );
  });
}
test("requires a complete quiz and valid option indices", () => {
  const question = {
    question: "2+2?",
    options: ["4", "1", "2", "3"],
    correctIndex: 0,
    explanation: "2+2=4",
  };
  const data = { title: "Math", questions: Array(10).fill(question) };
  assert.ok(validResult(data, "quiz"));
  for (const n of [-1, 0.5, 4]) {
    data.questions[0] = { ...question, correctIndex: n };
    assert.ok(!validResult(data, "quiz"));
  }
  data.questions.shift();
  assert.ok(!validResult(data, "quiz"));
});
test("checks plan structure and durations", () => {
  const task = { title: "Read", description: "Read the chapter", duration: 30 };
  const data = { plan: [{ day: 1, tasks: [task] }] };
  assert.ok(validResult(data, "plan"));
  task.duration = -10;
  assert.ok(!validResult(data, "plan"));
  assert.ok(!validResult({ plan: [] }, "plan"));
  assert.ok(!validResult({ plan: [{}] }, "plan"));
});
test("local page links and assets resolve", () => {
  const pages = [
    "index.html",
    "dashboard.html",
    "auth/login.html",
    "auth/reset.html",
    "auth/signup.html",
    "articles/articole.html",
    "tests/tests.html",
    "plans/personalisedPlans.html",
    "learning/styles.html",
  ];
  for (const path of pages) {
    const html = readFileSync(path, "utf8");
    for (const [, link] of html.matchAll(/(?:src|href)\s*=\s*"([^"]+)"/g)) {
      const url = new URL(link, "https://thinkr.local/" + path);
      if (url.hostname !== "thinkr.local" || link.includes("$")) continue;
      assert.ok(existsSync("." + url.pathname), path + " -> " + link);
      if (link.startsWith("#"))
        assert.ok(html.includes('id="' + link.slice(1) + '"'), link);
    }
  }
});
import { localDay, nextStreak } from "../ui/activity.js";
test("uses local calendar dates across year boundaries", () => {
  const jan = new Date(2026, 0, 1, 0, 5);
  assert.equal(localDay(jan, -1), "2025-12-31");
  assert.equal(localDay(jan), "2026-01-01");
});
test("second same-day session preserves streak and a gap preserves best", () => {
  const date = new Date(2026, 11, 23);
  const old = { lastDate: "2026-12-22", currentStreak: 4, longestStreak: 8 };
  const next = nextStreak(old, date);
  assert.equal(next.currentStreak, 5);
  assert.equal(nextStreak(next, date), null);
  assert.deepEqual(nextStreak(next, new Date(2026, 11, 25)), {
    lastDate: "2026-12-25",
    currentStreak: 1,
    longestStreak: 8,
  });
});
