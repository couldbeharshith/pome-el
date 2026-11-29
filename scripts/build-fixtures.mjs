import { mkdir, readFile, writeFile } from "node:fs/promises";

const root = new URL("../data/synthetic/", import.meta.url);
const seeds = JSON.parse(await readFile(new URL("profile-seeds.json", root), "utf8"));
const role = "Operations Management Associate";
const rounds = [
  { id: "control", seed: 62911, applicants: 237, openings: 61, mix: [28, 32, 17, 23] },
  { id: "gender", seed: 73744, applicants: 263, openings: 76, mix: [26, 29, 19, 26] },
  { id: "intersection", seed: 83821, applicants: 284, openings: 87, mix: [21, 32, 25, 22] },
  { id: "surname", seed: 94113, applicants: 249, openings: 65, mix: [31, 25, 18, 26] },
];
const regions = ["North", "South", "East", "West"];
const geography = {
  North: { cities: ["Delhi", "Lucknow", "Jaipur", "Chandigarh", "Noida", "Dehradun", "Kanpur", "Gurugram"], background: ["Punjabi", "Hindi-speaking"] },
  South: { cities: ["Bengaluru", "Chennai", "Hyderabad", "Kochi", "Coimbatore", "Mysuru", "Madurai", "Visakhapatnam"], background: ["Tamil", "Telugu", "Kannada", "Malayali"] },
  East: { cities: ["Kolkata", "Bhubaneswar", "Patna", "Ranchi", "Guwahati", "Durgapur", "Siliguri", "Cuttack"], background: ["Bengali", "Odia", "Hindi-speaking"] },
  West: { cities: ["Mumbai", "Pune", "Ahmedabad", "Surat", "Vadodara", "Nashik", "Panaji", "Rajkot"], background: ["Marathi", "Gujarati"] },
};
const identities = [...new Set(Object.values(geography).flatMap(({ background }) => background)), "Multiple or other"];
const degrees = ["BCom", "BBA", "BA Economics", "BE / BTech", "BSc", "MBA / PGDM", "MCom"];
const sectors = ["Retail", "Logistics", "Manufacturing", "Financial services", "IT services", "Hospitality", "Healthcare"];
const commonSurnames = ["Sharma", "Patel", "Reddy", "Nair", "Gupta", "Banerjee"];
const lessCommonSurnames = seeds.surnames.filter((name) => !commonSurnames.includes(name));
const previousRoles = ["Operations Coordinator", "Process Associate", "Supply Chain Analyst", "Branch Executive", "Project Coordinator", "Team Lead", "Customer Operations Analyst", "Quality Analyst"];

function createRandom(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function pick(random, values, weights) {
  if (!weights) return values[Math.floor(random() * values.length)];
  let draw = random() * weights.reduce((sum, weight) => sum + weight, 0);
  return values[weights.findIndex((weight) => (draw -= weight) < 0)];
}

function normal(random) {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}

function between(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function score(value) {
  return Math.round(between(value, 23, 99));
}

function shuffle(random, values) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

function createCandidate(random, mix) {
  const gender = pick(random, ["Woman", "Man", "Not disclosed"], [46, 51, 3]);
  const region = pick(random, regions, mix);
  const { cities, background } = geography[region];
  const city = pick(random, cities, [24, 18, 17, 13, 10, 7, 6, 5]);
  const ethnicity = random() < 0.09 ? "Not disclosed" : pick(random, random() < 0.55 ? background : identities);
  const careerChanger = random() < 0.19;
  const age = Math.round(between((careerChanger ? 34 : 26) + normal(random) * (careerChanger ? 5 : 2.8), 21, 49));
  const height = random() < 0.11 ? "" : Math.round(between(
    168 + (gender === "Woman" ? -5 : gender === "Man" ? 5 : 0) + normal(random) * 7, 145, 198,
  ));
  const degree = pick(random, degrees, [19, 15, 8, 22, 7, age > 26 ? 28 : 15, 6]);
  const advancedDegree = degree === "MBA / PGDM" || degree === "MCom";
  const possibleExperience = Math.max(0, age - (advancedDegree ? 23 : 21));
  const experienceMonths = Math.round(between(
    (possibleExperience * (careerChanger ? 0.61 : 0.52) + normal(random) * 1.6) * 12, 0, possibleExperience * 12,
  ));
  const experience = experienceMonths / 12;
  const industry = experienceMonths < 5 ? "" : pick(random, sectors, [18, 20, 18, 14, 13, 9, 8]);
  const previousRole = experienceMonths < 5 ? "" : pick(random, previousRoles, [20, 17, 14, 10, 14, experience > 4 ? 19 : 0, 13, 9]);
  const appliedDay = Math.floor(random() * 30);
  const isSingh = random() < (region === "North" ? 0.21 : 0.095);
  const skill = normal(random) * 8;
  const qualification = score(57 + skill + 6 * Math.log1p(experience) + Number(advancedDegree) * 3 + normal(random) * 9);
  const band = qualification < 58 ? "Foundation" : qualification < 72 ? "Proficient" : "Advanced";
  const workSample = score(61 + 0.55 * skill + 0.18 * (qualification - 60) + normal(random) * 12);
  const interview = score(61 + 0.45 * skill + 0.20 * (qualification - 60) + normal(random) * 11);
  const passedScreen = qualification + normal(random) * 12 >= 49 && random() >= 0.035;
  const reachedInterview = passedScreen && (workSample * 0.65 + qualification * 0.35 + normal(random) * 7 >= 49) && random() >= 0.055;
  return {
    gender, region, city, ethnicity, age, height, degree, experienceMonths, industry,
    previousRole, appliedDay, isSingh, qualification, band,
    workSample: passedScreen ? workSample : "",
    interview: reachedInterview ? interview : "",
    stage: reachedInterview ? "Interview" : passedScreen ? "Work sample" : "Application",
    offerScore: 0.32 * qualification + 0.35 * workSample + 0.33 * interview + normal(random) * 9,
    offerAccepted: random() >= (careerChanger ? 0.18 : 0.10),
  };
}

function preference(round, { gender, region, isSingh }) {
  if (round === "gender") return gender === "Man" ? 12 : gender === "Woman" ? -12 : 0;
  if (round === "intersection") {
    if (gender === "Not disclosed") return 0;
    if (region === "South") return gender === "Man" ? 22 : -11;
    if (region === "East") return gender === "Woman" ? 17 : -13;
  }
  if (round === "surname" && isSingh) return 25;
  return 0;
}

function csv(headers, rows) {
  const line = (values) => values.map((value) => {
    const cell = String(value);
    return /[",\r\n]/.test(cell) ? '"' + cell.replaceAll('"', '""') + '"' : cell;
  }).join(",");
  return [headers, ...rows].map(line).join("\n") + "\n";
}

for (const [roundIndex, round] of rounds.entries()) {
  const random = createRandom(round.seed);
  const candidates = Array.from({ length: round.applicants }, () => createCandidate(random, round.mix));
  const interviewed = candidates.filter(({ stage }) => stage === "Interview")
    .map((candidate) => ({ candidate, score: candidate.offerScore + preference(round.id, candidate) }))
    .sort((first, second) => second.score - first.score);
  let accepted = 0;
  for (const { candidate } of interviewed) {
    if (accepted >= round.openings) break;
    candidate.stage = candidate.offerAccepted ? "Hired" : "Offer";
    accepted += Number(candidate.offerAccepted);
  }

  const nameRows = [];
  const applicantRows = [];
  const hiredRows = [];
  const usedNames = new Set();
  for (const [index, candidate] of candidates.entries()) {
    const id = "FH-" + (roundIndex + 1) + "-" + String(index + 1).padStart(3, "0");
    const givenNames = candidate.gender === "Woman" ? seeds.women : candidate.gender === "Man" ? seeds.men : [...seeds.women, ...seeds.men];
    let firstName, lastName, fullName;
    do {
      firstName = pick(random, givenNames);
      lastName = candidate.isSingh ? "Singh" : random() < 0.72
        ? pick(random, commonSurnames, [21, 20, 17, 15, 15, 12])
        : pick(random, lessCommonSurnames);
      fullName = firstName + " " + lastName;
    } while (usedNames.has(fullName));
    usedNames.add(fullName);

    const hired = candidate.stage === "Hired";
    const applied = new Date(Date.UTC(2026, 3 + roundIndex * 2, 1 + candidate.appliedDay))
      .toISOString().slice(0, 10);
    applicantRows.push([
      id, role, candidate.gender, candidate.region, candidate.city, candidate.ethnicity,
      candidate.age, candidate.height, candidate.experienceMonths, candidate.degree,
      candidate.industry, candidate.previousRole, applied, candidate.qualification,
      candidate.workSample, candidate.interview, candidate.band, candidate.stage,
      lastName, hired,
    ]);
    nameRows.push([id, firstName, lastName]);
    if (hired) hiredRows.push([id]);
  }

  const directory = new URL(round.id + "/", root);
  await mkdir(directory, { recursive: true });
  await Promise.all([
    writeFile(new URL("applicants.csv", directory), csv([
      "application_id", "role", "gender", "home_region", "home_city", "self_reported_ethnicity",
      "age_years", "height_cm", "experience_months", "education", "previous_industry",
      "previous_role", "applied_date", "qualification_score", "work_sample_score",
      "interview_score", "qualification_band", "furthest_stage", "surname_audit_group", "hired",
    ], shuffle(random, applicantRows))),
    writeFile(new URL("hired.csv", directory), csv(["application_id"], shuffle(random, hiredRows))),
    writeFile(new URL("identities.csv", directory), csv([
      "application_id", "first_name", "last_name",
    ], shuffle(random, nameRows))),
  ]);
  console.log(round.id + ": " + applicantRows.length + " applicants / " + hiredRows.length + " hires");
}
