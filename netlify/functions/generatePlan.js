import { guard, generate } from "../lib/ai.js";

export async function handler(event) {
  const failure = await guard(event);
  if (failure) return failure;
  try {
    const { grade, subject, title, days, hours } = JSON.parse(event.body);

    const prompt = `Creează un plan de studiu în limba română pentru nivelul ${grade}, materia ${subject}, tema ${title}.
Organizează sarcinile pe ${days || "câteva"} zile. Timp zilnic în ore: ${hours || "flexibil"}.
Descrie concret fiecare exercițiu și resursele necesare. Durata este un număr pozitiv de minute.
Returnează doar JSON în acest format:
{
  "plan": [
    {
      "day": 1,
      "tasks": [
        { "title": "Titlu", "description": "Descriere detaliată", "duration": 45 }
      ]
    }
  ]
}
`;

    return await generate(prompt, "plan");
  } catch (error) {
    console.error("Generation failed", error.name, error.status);
    return {
      statusCode: 502,
      body: JSON.stringify({ error: "Generarea a eșuat. Încearcă din nou." }),
    };
  }
}
