import { createRemoteJWKSet, jwtVerify } from "jose";
import OpenAI from "openai";

const keys = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);
const project = process.env.FIREBASE_PROJECT_ID || "thinkr-infoeducatie";
const error = (statusCode, message) => ({
  statusCode,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ error: message }),
});

export async function guard(event) {
  if (event.httpMethod !== "POST") return error(405, "Metodă neacceptată.");
  const header =
    event.headers?.authorization || event.headers?.Authorization || "";
  if (!header.startsWith("Bearer "))
    return error(401, "Autentificare necesară.");
  try {
    await jwtVerify(header.slice(7), keys, {
      issuer: "https://securetoken.google.com/" + project,
      audience: project,
      algorithms: ["RS256"],
      requiredClaims: ["sub", "exp", "iat"],
    });
  } catch {
    return error(401, "Sesiune invalidă. Autentifică-te din nou.");
  }
  if (!process.env.OPENAI_API_KEY)
    return error(503, "Serviciul AI nu este configurat.");
  if (
    typeof event.body !== "string" ||
    !event.body ||
    event.body.length > 64000
  )
    return error(400, "Cerere goală sau prea mare.");
  if (!event.headers?.["content-type"]?.startsWith("multipart/form-data")) {
    try {
      const body = JSON.parse(event.body);
      if (!body || typeof body !== "object" || Array.isArray(body))
        throw new Error();
    } catch {
      return error(400, "Date invalide.");
    }
  }
}

export function validResult(data, kind) {
  const text = (value) => typeof value === "string" && value.trim().length > 0;
  if (kind === "quiz")
    return (
      text(data?.title) &&
      Array.isArray(data.questions) &&
      data.questions.length === 10 &&
      data.questions.every(
        (q) =>
          text(q?.question) &&
          text(q.explanation) &&
          Array.isArray(q.options) &&
          q.options.length === 4 &&
          q.options.every(text) &&
          Number.isInteger(q.correctIndex) &&
          q.correctIndex >= 0 &&
          q.correctIndex < 4,
      )
    );
  return (
    Array.isArray(data?.plan) &&
    data.plan.length > 0 &&
    data.plan.every(
      (day) =>
        (text(day?.day) || Number.isInteger(day?.day)) &&
        Array.isArray(day.tasks) &&
        day.tasks.every(
          (task) =>
            text(task?.title) &&
            text(task.description) &&
            Number(task.duration) > 0,
        ),
    )
  );
}

export async function generate(prompt, kind) {
  const client = new OpenAI({ timeout: 25000, maxRetries: 0 });
  const lesson = kind === "lesson";
  const completion = await client.chat.completions.create({
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    messages: [{ role: "user", content: prompt }],
    ...(!lesson && { response_format: { type: "json_object" } }),
  });
  const raw = completion.choices[0].message.content?.trim();
  if (!raw) throw new Error("Empty generation");
  const data = lesson ? { content: raw } : JSON.parse(raw);
  if (!lesson && !validResult(data, kind))
    return error(502, "Răspuns incomplet. Încearcă din nou.");
  return {
    statusCode: 200,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  };
}
