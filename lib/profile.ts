export const profileFields = [
  {key:"name", label:"Full name", required:true, max:120},
  {key:"age", label:"Age (optional)", max:3},
  {key:"state", label:"Home state or union territory", required:true, max:120},
  {key:"city", label:"Current city", max:120},
  {key:"phone", label:"Phone number", max:40},
  {key:"education", label:"Education and qualifications", required:true, multiline:true, max:4000},
  {key:"skills", label:"Skills", required:true, max:2000},
  {key:"experience", label:"Work experience and internships", required:true, multiline:true, max:6000},
  {key:"projects", label:"Projects", multiline:true, max:5000},
  {key:"certificates", label:"Certifications and achievements", multiline:true, max:3000},
  {key:"portfolio", label:"Portfolio and professional links", multiline:true, max:2000},
  {key:"languages", label:"Languages", max:500},
  {key:"availability", label:"Availability or notice period", max:300}
] as const;
export type ProfileData = Record<(typeof profileFields)[number]["key"],string>;
