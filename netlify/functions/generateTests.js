import { guard, generate } from "../lib/ai.js";

export async function handler(event) {
  const failure = await guard(event);
  if (failure) return failure;
  try {
    const { grade, subject, testTitle, details, userId } = JSON.parse(
      event.body,
    );

    const prompt = `
Creează un test pentru disciplina "${subject}", destinat unui elev de clasa/ nivelul  ${grade}, pe tema "${testTitle}".

Cerințe:
- Testul trebuie să conțină exact 10 întrebări.
- Întrebările trebuie să fie de dificultate medie sau ridicată.
- Fiecare întrebare trebuie să aibă:
  - 4 variante de răspuns (a, b, c, d)
  - Doar un singur răspuns corect (indexul răspunsului corect între 0 și 3, în câmpul "correctIndex")
  - O explicație clară a răspunsului
  - urmareste cu strictete aceste detalii: ${details}
Formatul trebuie să fie JSON valid, astfel:

{
  "title": "Titlul testului",
  "questions": [
    {
      "question": "Textul întrebării...",
      "options": ["Răspuns A", "Răspuns B", "Răspuns C", "Răspuns D"],
      "correctIndex": 1,
      "explanation": "Explicația răspunsului..."
    }
  ]
}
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
