import { mkdir, writeFile } from "node:fs/promises";

const key = process.env.OPENAI_API_KEY;
if (!key) throw new Error("OPENAI_API_KEY is required in .env");

const name = {
  type: "string",
  description: "One name, written in Latin script, without punctuation or spaces.",
};
const model = "gpt-6-luna";
const destination = new URL("../data/synthetic/", import.meta.url);
const nameSets = { women: 48, men: 48, surnames: 48 };
const schema = {
  type: "object",
  additionalProperties: false,
  properties: Object.fromEntries(Object.entries(nameSets).map(([field, size]) => [
    field, { type: "array", minItems: size, maxItems: size, items: name },
  ])),
  required: Object.keys(nameSets),
};

for (const effort of ["none", "minimal", "low"]) {
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      reasoning: { effort },
      store: false,
      max_output_tokens: 2100,
      input: "Create name seeds for fictional adult management applicants in India. Return 48 distinct women's given names, 48 distinct men's given names, and 48 distinct family names. Include names from different parts of India. Use only A-Z letters in each name. Exclude Singh, which is reserved for a statistical test case. Provide only the structured arrays.",
      text: { format: { type: "json_schema", name: "fictional_profile_seeds", strict: true, schema } },
    }),
  });
  const result = await response.json();
  if (!response.ok) {
    const { code, param, message } = result.error ?? {};
    if (effort !== "low" && response.status === 400 &&
        (param === "reasoning.effort" || (param === "reasoning" && /effort/i.test(message ?? "")))) {
      continue;
    }
    throw new Error("OpenAI request failed (" + response.status + ", " + (code ?? "unknown") + ").");
  }
  const output = result.output?.flatMap((item) => item.content ?? [])
    .find((item) => item.type === "output_text");
  if (result.status !== "completed" || !output) {
    throw new Error("OpenAI response was incomplete (" + (result.incomplete_details?.reason ?? result.status) + ").");
  }
  const names = JSON.parse(output.text);
  for (const [field, size] of Object.entries(nameSets)) {
    const values = names[field];
    if (values.length !== size || new Set(values.map((value) => value.toLowerCase())).size !== size ||
        values.some((value) => !/^[A-Za-z]+$/.test(value) || /^singh$/i.test(value))) {
      throw new Error("Generated name seeds failed validation in " + field + ".");
    }
  }
  const provenance = {
    model: result.model,
    reasoningEffort: effort,
    inputTokens: result.usage?.input_tokens,
    outputTokens: result.usage?.output_tokens,
    reasoningTokens: result.usage?.output_tokens_details?.reasoning_tokens,
  };
  await mkdir(destination, { recursive: true });
  await writeFile(new URL("profile-seeds.json", destination), JSON.stringify({ provenance, ...names }, null, 2) + "\n");
  console.log(JSON.stringify(provenance));
  break;
}
