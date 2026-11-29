# FairHire Analytics

FairHire is a Principles of Management and Economics (PoME) research and software project about transparency in AI-assisted recruitment, with an emphasis on management roles in India. Applicants need to know where they stand, how their applications were evaluated, and how to request a review. Employers need to see whether selection outcomes show patterns worth investigating and which changes could improve future hiring rounds.

## Research study

The Phase I study asks how perceived transparency and bias relate to applicants’ perceptions of fairness and trust, and how those perceptions relate to their willingness to participate in AI-assisted hiring. It also compares candidate perceptions of human-led and AI-assisted screening. The proposed respondents were engineering students, recent graduates, and young professionals.

The Phase II Google Forms questionnaire covers hiring experience, perceived unfair treatment, satisfaction with AI-assisted interviews, comfort with AI screening, comparisons with recruiter-only screening, perceived bias, willingness to apply, disclosure timing, rejection feedback, human review, and application tracking. It collects an age band and leaves the final suggestions question optional. Keep the survey’s measures of perception distinct from the employer audit’s measures of actual selection outcomes.

`FairHire_survey_125.csv` contains all the real human responses.

## Employer-side audit

The proposed input is authorized company data for a defined role and hiring round. Start with two datasets, one for everyone who applied and one for those who were hired. Link the hired records to the original applicant pool using a stable candidate or application ID. Where available, use job-relevant qualifications, stage outcomes, and the criteria used to assess candidates. Keep direct identifiers such as names separate from the records used for analysis. Potential profile fields discussed for the project include gender, region within India, race, ethnicity, and height. Use only fields needed for a defined audit question and available for authorized use. A surname can be examined as an observed pattern where authorized. Use independently recorded data for group identity, region, or ethnicity.

FairHire should compare each group’s selection rate using its own applicant count as the denominator. Where the data supports it, compare candidates for the same role or stage with similar job-relevant qualifications. The analysis should surface intersections and concentrations, such as a hiring round where all selected candidates are men from South India or share the surname Singh. Show the underlying counts, sample size, relevant comparisons, and uncertainty. Treat each flag as a signal for human investigation. A concentration can reflect the applicant pool, role requirements, a small sample, or how the hiring process was run. An audit of results alone cannot establish where a disparity arose or whether AI caused it.

The employer dashboard should show selection patterns and supporting evidence after a hiring round. It should help HR investigate flagged cases, review screening criteria or scoring practices, document changes, and compare outcomes in later rounds. The system supports auditing and review. Hiring decisions stay with the employer.

## Applicant dashboard

Applicants should be able to track their applications across participating employers, see the current stage, and view the outcome once it is available. When an employer provides a decision reason, the dashboard should explain the relevant job criteria and state how AI contributed if that information was recorded. Use employer-provided reasons or documented decision records as the source. If the available records cannot support a specific explanation, show that the reason is unavailable. Where the employer offers a review process, let applicants request reconsideration or follow up with a recruiter. Applicants should see only their own application information.

## Management and CSR context

The project connects human resource management, managerial accountability, equal opportunity, and the effect of candidate trust on participation in hiring. FairHire can support broader inclusion and responsible HR goals. India’s Companies Act lists promoting gender equality and reducing certain inequalities among Schedule VII CSR activities. The Ministry of Corporate Affairs excludes activities in the normal course of business from statutory CSR eligibility. Frame routine hiring audits as responsible HR governance. [Companies Act, Schedule VII](https://www.indiacode.nic.in/bitstream/123456789/2114/5/A2013-18.pdf) · [Ministry of Corporate Affairs CSR FAQs](https://www.mca.gov.in/Ministry/pdf/FAQ_CSR.pdf)

## Implementation status

The audit and dashboards are proposed. The model, statistical methods, data schema, and application stack are open decisions. Keep employer hiring records and API credentials out of committed files, test data, and logs. Use clearly labeled synthetic fixtures for development until authorized hiring data is available.
