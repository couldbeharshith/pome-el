# FairHire Analytics

FairHire is a PoME research and software project on transparency in AI-assisted recruitment for management roles in India. Its statistical audit flags hiring patterns for employer investigation. The applicant portal publishes employer-recorded reasons and review responses. The research page presents aggregate questionnaire results.

## Run locally

Install Bun, then run `bun install` and `bun run dev`. Open [FairHire](http://localhost:3000). The Audit demo contains five synthetic rounds. Choose Employer or Applicant and open a demo workspace to try both sides of the same review. Each demo session gets its own synthetic records.

## Single-company hosting

Run one installation and one private database per employer. The first provisioned HR account establishes the company. Use a separate database for each independently hosted company. Disposable demo sessions have isolated synthetic workspaces.

## Employer and applicant accounts

Applicants can register at /signup, complete a reusable profile, and upload a PDF résumé of up to 5 MB. One click submits a copy of the profile and résumé to a published role. HR can open the submission in Applicant tracking. Self-registered accounts can access their own portal submissions. An operator provisions HR accounts and can provision verified applicants for employer-entered records. Set `FAIRHIRE_ACCOUNT_PASSWORD` privately in the provisioning process environment. Use a password of at least 12 characters. Run one of the following with the same database configuration as the application.

```sh
bun run account employer hr@example.org "HR reviewer" "Example employer"
bun run account applicant candidate@example.org "Applicant"
```

For another reviewer in an existing company, set `FAIRHIRE_ACCOUNT_COMPANY_ID` to the company ID returned when the first reviewer was created. Clear the provisioning password from the environment after use. Employer records are scoped to their company. Applicants see updates published to their provisioned email.

## Use the project

- **Hire for a role.** In Employer → Manage roles, choose Create role. Enter the title, location, responsibilities, and selection criteria. Save a draft or choose Published to applicants. Applicants click Apply on the dashboard to submit their saved profile and résumé. HR can review submissions from the role, publish stage updates and offers, and close the vacancy. Applicants can accept an offer, decline, withdraw, or request review when offered.
- **Audit a round.** In Employer → Import a round, upload the applicant pool and hired list for the same role. Both files use a unique `application_id`. Select only authorized dimensions. The import page lists the supported columns and provides sample CSVs. For the sample files, enter the role “Operations Management Associate”. Private imports persist aggregate results and stage comparisons. Raw upload files are processed in memory.
- **Investigate a signal.** Inspect each group’s hires, applicant count, comparison population, and Wilson interval. Where qualification bands support it, the audit standardizes group differences. Imported rounds also support explicitly labeled raw comparisons. Exact tests use Holm correction per view. Counts can reveal concentrations even when samples are too small to test. Stage progression assumes an ordered pipeline and uses the preceding represented stage as its denominator. Save investigation notes and compare rounds for the same role.
- **Publish decisions.** In Applicant tracking, add a reference and applicant account email, then publish stages, outcomes, job criteria, documented reasons, and recorded AI involvement. Employers may enable recruiter review on rejected applications. Applicants can request review once and read the recruiter’s response in their portal.
- **Explore research.** The Research page reads the locally supplied Phase II CSV and aggregates closed-response questions. Optional free text stays private. The study measures applicant perceptions separately from the employer audit of selection outcomes.

## Runtime and storage

Use `bun run build` and `bun run start` for a production build on a persistent server. The application requires a writable SQLite database. Its default path is `.fairhire/fairhire.sqlite`. Set `FAIRHIRE_DB_PATH` to select a private persistent volume. Restrict access to that volume and back it up using SQLite-compatible backups. A static export cannot serve the private workspaces.

Serve production traffic over HTTPS. Secure cookies are enabled in production. Set `FAIRHIRE_COOKIE_SECURE=0` only for a local HTTP production preview. Set `FAIRHIRE_DISABLE_DEMO=1` to disable new synthetic workspaces. The public sample audit always uses the synthetic fixture directories. Supply `FairHire_survey_125.csv` at the project root or set `FAIRHIRE_SURVEY_PATH` on the server. Without the private file, the research page displays an unavailable state.

Run `bun run test` for regression tests and `bun run typecheck` for TypeScript verification.
