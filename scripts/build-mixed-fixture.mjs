import { mkdir, readFile, writeFile } from "node:fs/promises";

const directory = new URL("../data/synthetic/mixed/", import.meta.url);
const seeds = JSON.parse(await readFile(new URL("../profile-seeds.json", directory), "utf8"));
const role = "Operations Management Associate";
const size = 837;
const capacity = 164;
const regions = ["North", "South", "East", "West", "Central"];
const cities = [
  ["Delhi", "Jaipur", "Noida", "Lucknow", "Chandigarh", "Dehradun", "Ludhiana"],
  ["Bengaluru", "Chennai", "Hyderabad", "Kochi", "Coimbatore", "Mysuru", "Mangaluru"],
  ["Kolkata", "Bhubaneswar", "Ranchi", "Patna", "Guwahati", "Cuttack", "Jamshedpur"],
  ["Mumbai", "Pune", "Ahmedabad", "Surat", "Nashik", "Vadodara", "Panaji"],
  ["Indore", "Bhopal", "Raipur", "Jabalpur", "Gwalior", "Ujjain", "Bilaspur"],
];
const backgrounds = [
  ["Hindi-speaking", "Punjabi", "Kashmiri"], ["Tamil", "Telugu", "Kannada", "Malayali"],
  ["Bengali", "Odia", "Assamese", "Hindi-speaking"], ["Marathi", "Gujarati", "Konkani"],
  ["Hindi-speaking", "Chhattisgarhi", "Marathi"],
];
const allBackgrounds = [...new Set(backgrounds.flat()), "Multiple or other"];
const sources = [
  { name: "Job board", weight: 29, regions: [25, 29, 16, 21, 9], profiles: [24, 46, 22, 8], peak: 11, spread: 9, screen: 0 },
  { name: "Careers site", weight: 27, regions: [28, 28, 19, 18, 7], profiles: [29, 48, 17, 6], peak: 20, spread: 10, screen: 1 },
  { name: "Employee referral", weight: 17, regions: [35, 25, 9, 25, 6], profiles: [14, 57, 20, 9], peak: 25, spread: 8, screen: 7 },
  { name: "Campus drive", weight: 15, regions: [19, 38, 17, 17, 9], profiles: [93, 6, 1, 0], peak: 9, spread: 2, screen: -1 },
  { name: "Recruitment agency", weight: 12, regions: [22, 16, 25, 24, 13], profiles: [7, 57, 24, 12], peak: 35, spread: 6, screen: 3 },
];
const careerProfiles = [
  { age: 23.5, spread: 1.7, education: [25, 24, 29, 10, 11, 1], experienceShare: 0.30, skill: -3 },
  { age: 29, spread: 4.3, education: [22, 12, 30, 7, 27, 2], experienceShare: 0.79, skill: 5 },
  { age: 34.5, spread: 4.7, education: [23, 10, 28, 16, 19, 4], experienceShare: 0.61, skill: 0 },
  { age: 43, spread: 3.8, education: [26, 9, 18, 13, 25, 9], experienceShare: 0.44, skill: 0 },
];
const degrees = ["BCom", "BBA", "BE / BTech", "BA / BSc", "MBA / PGDM", "Diploma"];
const careerPaths = [
  ["Logistics", ["Dispatch Coordinator", "Inventory Analyst", "Warehouse Supervisor"]],
  ["Retail", ["Store Operations Associate", "Category Coordinator", "Assistant Store Manager"]],
  ["Manufacturing", ["Production Planner", "Process Engineer", "Quality Analyst"]],
  ["Financial services", ["Branch Operations Associate", "Claims Analyst", "Service Team Lead"]],
  ["IT services", ["Service Desk Analyst", "Project Coordinator", "Delivery Associate"]],
  ["Healthcare", ["Clinic Administrator", "Scheduling Coordinator", "Operations Executive"]],
  ["Hospitality", ["Front Office Executive", "Revenue Coordinator", "Duty Manager"]],
  ["Public services", ["Program Associate", "Procurement Assistant", "Field Coordinator"]],
];
const commonSurnames = ["Singh", "Sharma", "Patel", "Gupta", "Reddy", "Banerjee", "Nair", "Khan"];
const otherSurnames = seeds.surnames.filter((name) => !commonSurnames.includes(name));
const surnameWeights = [
  [23, 18, 8, 18, 6, 6, 6, 15], [11, 10, 8, 8, 29, 6, 21, 9],
  [12, 9, 7, 10, 5, 35, 7, 15], [12, 12, 29, 18, 6, 6, 7, 10],
  [20, 18, 15, 15, 7, 7, 6, 12],
];

let state = 162433;
function random() {
  state = (Math.imul(1664525, state) + 1013904223) >>> 0;
  return state / 4294967296;
}

function sample(values, weights) {
  if (!weights) return values[Math.floor(random() * values.length)];
  let position = random() * weights.reduce((total, weight) => total + weight, 0);
  return values[weights.findIndex((weight) => (position -= weight) < 0)];
}

function normal() {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}

function rounded(value, min, max) {
  return Math.round(Math.max(min, Math.min(max, value)));
}

function labelScore(score) {
  return score < 58 ? "Foundation" : score < 72 ? "Proficient" : "Advanced";
}

function formatCsv(headers, rows) {
  return [headers, ...rows].map((row) => row.map((value) => {
    const text = String(value);
    return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
  }).join(",")).join("\n") + "\n";
}

function makeCandidate(index) {
  const source = sample(sources, sources.map(({ weight }) => weight));
  const region = sample(regions, source.regions);
  const area = regions.indexOf(region);
  const city = sample(cities[area], [25, 19, 14, 13, 11, 10, 8]);
  const gender = sample(["Woman", "Man", "Not disclosed"], source.name === "Campus drive" ? [53, 44, 3] : [44, 52, 4]);
  const background = random() < (source.name === "Job board" ? 0.17 : 0.09)
    ? "Not disclosed" : sample(random() < 0.64 ? backgrounds[area] : allBackgrounds);
  const career = sample(careerProfiles, source.profiles);
  const age = rounded(career.age + normal() * career.spread, 21, 49);
  const education = sample(degrees, career.education);
  const earliestWorkAge = education === "MBA / PGDM" && age >= 24 ? 23 : 20;
  const yearsAvailable = Math.max(0, age - earliestWorkAge);
  const experience = rounded(yearsAvailable * 12 * career.experienceShare + normal() * 23, 0, yearsAvailable * 12);
  const [industry, roles] = sample(careerPaths, [19, 17, 16, 14, 13, 7, 10, 4]);
  const heightMean = gender === "Woman" ? 161 : gender === "Man" ? 172 : 166;
  const height = random() < (source.name === "Careers site" ? 0.13 : 0.29)
    ? "" : rounded(heightMean + normal() * 7, 145, 199);
  const last = random() < 0.75 ? sample(commonSurnames, surnameWeights[area]) : sample(otherSurnames);
  const names = gender === "Woman" ? seeds.women : gender === "Man" ? seeds.men : [...seeds.women, ...seeds.men];
  const first = sample(names) + (random() < 0.045 ? " " + sample(names) : "");
  const appliedDay = rounded(source.peak + normal() * source.spread, 0, 46);
  const applied = new Date(Date.UTC(2026, 8, 7 + appliedDay)).toISOString().slice(0, 10);

  const skills = career.skill + normal() * 9;
  const qualification = rounded(59 + skills + 4.7 * Math.log1p(experience / 12) + normal() * 10.5, 23, 99);
  const panel = sample(["Panel A", "Panel B", "Panel C"], source.name === "Campus drive" ? [15, 62, 23] : [42, 30, 28]);
  const panelAdjustment = panel === "Panel A" ? 5 : panel === "Panel C" ? -3 : 0;
  const scoreShock = random() < 0.15 ? normal() * 29 : normal() * 7;
  const work = rounded(62 + skills * 0.7 + normal() * 11 + scoreShock * 0.55, 18, 99);
  const interview = rounded(61 + skills * 0.5 + normal() * 13 + panelAdjustment - scoreShock * 0.52, 18, 99);
  const screenShift = source.screen - (region === "East" ? 10 : 0) - (age >= 40 ? 6 : 0);
  const screened = qualification + screenShift + normal() * 12 >= 49 && random() >= 0.06;
  const portfolioRoute = source.name === "Employee referral" && experience >= 28 && random() < 0.25;
  const advanced = screened && (portfolioRoute || work * 0.68 + qualification * 0.32 + normal() * 8 >= 53) && random() >= 0.10;
  const stage = advanced ? "Interview" : screened && !portfolioRoute ? "Work sample" : "Application";
  const workSample = stage !== "Application" && !portfolioRoute && random() >= 0.045 ? work : "";
  const interviewScore = advanced && random() >= 0.05 ? interview : "";

  const merit = qualification * 0.32 + work * 0.28 + interview * 0.40 + normal() * 9;
  const finalShift = (gender === "Man" ? 8 : gender === "Woman" ? -6 : 0)
    + (age >= 40 ? -11 : 0) + (last === "Singh" ? 17 : 0) + (region === "East" ? -9 : 0)
    + (source.name === "Employee referral" ? 4 : 0);
  return {
    id: "FH-5-" + String(index + 1).padStart(3, "0"),
    gender, region, city, background, age, height, experience, education,
    industry: experience >= 4 ? industry : "",
    previousRole: experience >= 4 ? sample(roles, experience > 36 ? [26, 36, 38] : [52, 42, 6]) : "",
    first, last, applied, qualification, workSample, interviewScore, stage,
    source: source.name, reviewPanel: advanced ? panel : "",
    rank: merit + finalShift,
    offerAccepted: random() >= (source.name === "Recruitment agency" ? 0.24 : 0.13),
  };
}

const candidates = Array.from({ length: size }, (_, index) => makeCandidate(index));
const finalists = candidates.filter(({ stage }) => stage === "Interview").sort((a, b) => b.rank - a.rank);
let hires = 0;
for (const applicant of finalists) {
  if (hires >= capacity) break;
  applicant.stage = applicant.offerAccepted ? "Hired" : "Offer";
  hires += Number(applicant.offerAccepted);
}

const rows = candidates.map((item) => [
  item.id, role, item.gender, item.region, item.city, item.background, item.age, item.height,
  item.experience, item.education, item.industry, item.previousRole, item.applied,
  item.qualification, item.workSample, item.interviewScore, labelScore(item.qualification),
  item.stage, item.last, item.source, item.reviewPanel, item.stage === "Hired",
]);
await mkdir(directory, { recursive: true });
await Promise.all([
  writeFile(new URL("applicants.csv", directory), formatCsv([
    "application_id", "role", "gender", "home_region", "home_city", "self_reported_ethnicity",
    "age_years", "height_cm", "experience_months", "education", "previous_industry", "previous_role",
    "applied_date", "qualification_score", "work_sample_score", "interview_score", "qualification_band",
    "furthest_stage", "surname_audit_group", "application_source", "interview_panel", "hired",
  ], rows)),
  writeFile(new URL("hired.csv", directory), formatCsv(["application_id"],
    candidates.filter(({ stage }) => stage === "Hired").map(({ id }) => [id]))),
  writeFile(new URL("identities.csv", directory), formatCsv(["application_id", "first_name", "last_name"],
    candidates.map(({ id, first, last }) => [id, first, last]))),
]);
console.log("mixed: " + candidates.length + " applicants / " + hires + " hires");
