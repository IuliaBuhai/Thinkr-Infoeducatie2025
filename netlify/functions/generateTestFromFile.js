import { guard, generate } from "../lib/ai.js";
import Busboy from "busboy";
import { Buffer } from "buffer";

export async function handler(event) {
  const failure = await guard(event);
  if (failure) return failure;
  try {
    const bb = Busboy({ headers: event.headers });
    let fileBuffer = null;
    let grade = null;
    let subject = null;
    let testTitle = null;

    await new Promise((resolve, reject) => {
      bb.on("file", (name, file, info) => {
        const chunks = [];
        file.on("data", (chunk) => chunks.push(chunk));
        file.on("end", () => {
          fileBuffer = Buffer.concat(chunks);
        });
      });

      bb.on("field", (name, val) => {
        if (name === "grade") grade = val;
        if (name === "subject") subject = val;
        if (name === "testTitle") testTitle = val;
      });

      bb.on("error", reject);
      bb.on("finish", resolve);

      bb.end(
        Buffer.from(event.body, event.isBase64Encoded ? "base64" : "utf8"),
      );
    });

    if (!fileBuffer) throw new Error("No file uploaded");

    const text = fileBuffer.toString("utf-8");

    const prompt = `
Generează un test cu 10 întrebări grilă pe baza textului de mai jos.
- Fiecare întrebare are 4 opțiuni (a, b, c, d) și un singur răspuns corect
- Include un câmp "explanation" pentru fiecare întrebare
- Returnează DOAR JSON valid, în formatul:

{
  "title": "${testTitle}",
  "questions": [
    {
      "question": "Întrebarea...",
      "options": ["A", "B", "C", "D"],
      "correctIndex": 0,
      "explanation": "Explicația..."
    }
  ]
}

Text sursă:
"""
${text}
"""
    `.trim();

    return await generate(prompt, "quiz");
  } catch (error) {
    console.error("Generation failed", error.name, error.status);
    return {
      statusCode: 502,
      body: JSON.stringify({ error: "Generarea a eșuat. Încearcă din nou." }),
    };
  }
}
