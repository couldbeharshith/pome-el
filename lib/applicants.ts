import type { QualificationBand } from "./audit";

export const applicantStages = [
  { id: "Application", label: "Application" },
  { id: "Work sample", label: "Work sample" },
  { id: "Interview", label: "Interview" },
  { id: "Offer", label: "Offer not accepted" },
  { id: "Hired", label: "Hired" },
] as const;

export type ApplicantStage = (typeof applicantStages)[number]["id"];

export type ApplicantProfile = {
  id: string;
  name: string;
  surname: string;
  city: string;
  region: string;
  gender: string;
  ethnicity: string;
  age: number;
  height: number | null;
  education: string;
  experienceMonths: number;
  previousIndustry: string;
  previousRole: string;
  source?: string;
  interviewPanel?: string;
  applied: string;
  qualification: number;
  workSample: number | null;
  interview: number | null;
  band: QualificationBand;
  stage: ApplicantStage;
};
