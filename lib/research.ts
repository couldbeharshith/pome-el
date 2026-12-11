import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parse } from "csv-parse/sync";

const questions = [
  ["Sample", "Age group", "What is your age group?"],
  ["Sample", "Recent application outcome", "What happened with your most recent job application"],
  ["Experience", "Felt unfairly treated when applying", "Have you ever felt you were treated unfairly"],
  ["Experience", "AI interview experience and satisfaction", "How satisfied were you with your most recent"],
  ["Experience", "Comfort with AI screening", "How comfortable are you with AI helping"],
  ["Screening comparison", "Which screening is easier to understand?", "Which would be easier to understand?"],
  ["Screening comparison", "Which screening feels fairer?", "Which would feel fairer?"],
  ["Screening comparison", "Which screening is more trusted?", "Which would you trust more?"],
  ["Experience", "Perceived bias in AI-assisted hiring", "How much bias do you think"],
  ["Experience", "Likelihood of applying with AI screening", "How likely would you be to apply"],
  ["Transparency features", "When employers should disclose AI use", "When should an employer tell you"],
  ["Transparency features", "Preferred feedback after a rejection", "If you did not get an interview"],
  ["Transparency features", "Would request a recruiter review", "If you thought an AI-assisted rejection was unfair"],
  ["Transparency features", "What would improve trust most", "What would most improve your trust"],
  ["Transparency features", "Usefulness of online tracking", "How useful would it be to track"],
] as const;

export async function loadSurvey() {
  const file = resolve(/* turbopackIgnore: true */ process.env.FAIRHIRE_SURVEY_PATH ?? "FairHire_survey_125.csv");
  let csv;
  try {
    csv = await readFile(/* turbopackIgnore: true */ file, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
  return summarizeSurvey(csv);
}

export function summarizeSurvey(csv: string) {
  const [headers, ...rows] = parse(csv, { bom: true, skip_empty_lines: true, trim: true }) as string[][];
  if (!headers) throw new Error("The survey CSV is empty.");
  const indexes = questions.map(([, , match]) => headers.findIndex((header) => header.includes(match)));
  if (indexes.some((index) => index < 0) || new Set(indexes).size !== indexes.length) {
    throw new Error("The CSV does not match the FairHire Phase II survey.");
  }
  const items = questions.map(([category, title], index) => {
    const answers = rows.map((row) => row[indexes[index]]).filter(Boolean);
    const counts = new Map<string, number>();
    for (const answer of answers) counts.set(answer, (counts.get(answer) ?? 0) + 1);
    const options = [...counts].map(([label, count]) => ({ label, count }));
    if (index === 4 || index === 9) {
      options.sort((a, b) => Number(a.label) - Number(b.label));
    } else {
      options.sort((a, b) => b.count - a.count);
    }
    return { index, category, title, total: answers.length, options };
  });

  const associations = [5, 6, 7, 8].map((index) => {
    const groups = Map.groupBy(rows.filter((row) => row[indexes[index]] && /^[1-5]$/.test(row[indexes[9]])),
      (row) => row[indexes[index]]);
    const splits = [...groups].map(([label, group]) => ({
      label, count: group.length, likely: group.filter((row) => Number(row[indexes[9]]) >= 4).length,
    }));
    return { title: items[index].title, splits: splits.sort((a, b) => b.count - a.count) };
  });
  return { total: rows.length, items, associations };
}
