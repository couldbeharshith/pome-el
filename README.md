# FairHire Analytics

A PoME project for auditing hiring outcomes. Explore five demo hiring rounds, compare selection rates, and review applicant records.

```sh
bun install
bun run dev
```

Open [the local dashboard](http://localhost:3000). Use `bun run build` to create the static site in `out/`, `bun run start` to preview it, or `bun run test` to run the audit tests.

## Vercel

Import the GitHub repository in Vercel and deploy from its root. The included `vercel.json` sets the framework preset to Other, the build command to `bun run build`, and the output directory to `out`. Vercel detects Bun from the lockfile. The build uses the committed demo records and requires no environment variables.
