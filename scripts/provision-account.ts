import { provisionAccount } from "../lib/store";

const [role, email, name, company] = process.argv.slice(2);
const password = process.env.FAIRHIRE_ACCOUNT_PASSWORD;
if ((role !== "employer" && role !== "applicant") || !email || !name || !password) {
  console.error("Usage: bun run account <employer|applicant> <email> <display name> [company name]");
  console.error("Set FAIRHIRE_ACCOUNT_PASSWORD in the environment before running this command.");
  process.exit(1);
}
try {
  const { companyId } = provisionAccount({ role, email, name, company, password, companyId: process.env.FAIRHIRE_ACCOUNT_COMPANY_ID });
  console.log(companyId ? "Employer account created. Company ID: " + companyId : "Applicant account created.");
} catch (error) {
  if (error instanceof Error && error.message.includes("UNIQUE constraint")) console.error("An account already exists for that email.");
  else if (error instanceof Error && error.message.includes("FOREIGN KEY")) console.error("The company ID was not found.");
  else console.error(error instanceof Error ? error.message : "Account creation failed.");
  process.exit(1);
}
