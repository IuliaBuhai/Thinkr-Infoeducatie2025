import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPair, exportJWK, SignJWT } from "jose";

test("five Netlify handlers with local signed identity and simulated OpenAI transport", async (t) => {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "local", alg: "RS256" };
  const project = "thinkr-test";
  Object.assign(process.env, {
    FIREBASE_PROJECT_ID: project,
    OPENAI_API_KEY: "test-only",
    AI_ALLOWED_UIDS: "tester",
    OPENAI_MODEL: "gpt-5.4-nano",
  });
  const jwt = await new SignJWT({})
    .setProtectedHeader({ alg: "RS256", kid: "local" })
    .setSubject("tester")
    .setAudience(project)
    .setIssuer("https://securetoken.google.com/" + project)
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(privateKey);
  const event = {
    httpMethod: "POST",
    headers: {
      authorization: "Bearer " + jwt,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      subject: "Java",
      grade: "11",
      title: "Loops",
      testTitle: "Loops",
      tasks: "Loops",
      questions: ["Why?"],
      score: 50,
    }),
  };
  const plan = {
    plan: [{ day: 1, tasks: [{ title: "A", description: "B", duration: 30 }] }],
  };
  const quiz = {
    title: "Java",
    questions: Array(10).fill({
      question: "Q",
      options: ["a", "b", "c", "d"],
      correctIndex: 1,
      explanation: "B",
    }),
  };
  let reply,
    status = 200,
    calls = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (String(url).startsWith("https://www.googleapis.com/"))
      return Response.json({ keys: [jwk] });
    assert.equal(String(url), "https://api.openai.com/v1/chat/completions");
    const req = JSON.parse(options.body);
    assert.equal(req.store, false);
    assert.equal(req.model, "gpt-5.4-nano");
    assert.ok(req.max_completion_tokens <= 4096);
    calls++;
    return Response.json(
      status === 200
        ? {
            choices: [
              {
                message: {
                  content:
                    typeof reply === "string" ? reply : JSON.stringify(reply),
                },
              },
            ],
          }
        : { error: { message: "do not expose", code: reply } },
      { status },
    );
  });
  const { handler } = await import("../netlify/functions/generatePlan.js");
  process.env.AI_ALLOWED_UIDS = "another-user";
  assert.equal((await handler(event)).statusCode, 403);
  process.env.AI_ALLOWED_UIDS = "tester";
  delete process.env.OPENAI_API_KEY;
  assert.equal((await handler(event)).statusCode, 503);
  assert.equal(calls, 0);
  process.env.OPENAI_API_KEY = "test-only";
  for (const [name, data] of Object.entries({
    generatePlan: plan,
    generatePersonalisedPlans: plan,
    generateTests: quiz,
    getLecture: "<p>Java</p>",
    generateTestFromFile: quiz,
  })) {
    reply = data;
    const mod = await import("../netlify/functions/" + name + ".js");
    const request = structuredClone(event);
    if (name === "generateTestFromFile") {
      const form = new FormData();
      form.append("file", new Blob(["Java loops"]), "notes.txt");
      const body = new Response(form);
      request.headers["content-type"] = body.headers.get("content-type");
      request.body = Buffer.from(await body.arrayBuffer()).toString("base64");
      request.isBase64Encoded = true;
    }
    const result = await mod.handler(request);
    assert.equal(result.statusCode, 200, name + result.body.slice(0, 100));
    assert.deepEqual(
      JSON.parse(result.body),
      typeof data === "string" ? { content: data } : data,
    );
  }
  assert.equal(calls, 5);
  for (const [http, code, expected] of [
    [401, "invalid_api_key", 503],
    [429, "insufficient_quota", 503],
    [429, "rate_limit_exceeded", 429],
    [404, "model_not_found", 503],
  ]) {
    status = http;
    reply = code;
    const result = await handler(event);
    assert.equal(result.statusCode, expected);
    assert.ok(!result.body.includes("do not expose"));
  }
});
