import { guard, generate } from "../lib/ai.js";

export async function handler(event) {
  const failure = await guard(event);
  if (failure) return failure;
  try {
    const { title, questions, score } = JSON.parse(event.body);

    const prompt = `
      Creează o lecție pentru testul intitulat "${title}". Lecția trebuie să acopere toate subiectele menționate în următoarele întrebări: ${JSON.stringify(questions)}.
      Elevul a obținut un scor de ${score} puncte și dorește să-și îmbunătățească cunoștințele în acest domeniu.
      Răspunsul trebuie să conțină:
      - Paragrafe explicative,
      - Titluri de nivel 1-3 pentru structurare,
      - Să fie formatat în HTML valid (folosește tag-uri <p>, <h2>, <h3> etc.),
      Fără alte explicații suplimentare, doar conținutul lecției în format HTML.
    `;

    return await generate(prompt, "lesson");
  } catch (error) {
    console.error("Generation failed", error.name, error.status);
    return {
      statusCode: 502,
      body: JSON.stringify({ error: "Generarea a eșuat. Încearcă din nou." }),
    };
  }
}
