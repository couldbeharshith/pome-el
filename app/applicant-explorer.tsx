"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowRight, Search, Users, X } from "lucide-react";
import { applicantStages, type ApplicantProfile, type ApplicantStage } from "../lib/applicants";
import { roundAssetPath, type RoundId } from "../lib/rounds";

const stageLabels = Object.fromEntries(applicantStages.map(({ id, label }) => [id, label]));
const stageColors: Record<ApplicantStage, string> = {
  Application: "var(--stage-application)", "Work sample": "var(--stage-work)",
  Interview: "var(--stage-interview)", Offer: "var(--stage-offer)", Hired: "var(--mint)",
};
const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" });

function experience(months: number) {
  const years = Math.floor(months / 12);
  const remainder = months % 12;
  return [years ? years + " yr" : "", remainder ? remainder + " mo" : ""].filter(Boolean).join(" ") || "0 mo";
}

function StageTag({ stage }: { stage: ApplicantStage }) {
  return <span className="stage-tag" style={{ "--stage": stageColors[stage] } as CSSProperties}>
    <i aria-hidden="true" /> {stageLabels[stage]}
  </span>;
}

function Score({ label, value, reached }: { label: string; value: number | null; reached: boolean }) {
  const display = value === null ? (reached ? "No score recorded" : "Not reached") : value + " / 100";
  return <div className="profile-score">
    <div><span>{label}</span><strong>{display}</strong></div>
    {value !== null && <meter aria-label={label} min={0} max={100} value={value} />}
  </div>;
}

function Profile({ applicant }: { applicant: ApplicantProfile }) {
  return <section className="profile-details" aria-label="Selected applicant">
    <div className="profile-id"><StageTag stage={applicant.stage} /><span>{applicant.id}</span></div>
    <h3>{applicant.name}</h3>
    <p>{applicant.city}, {applicant.region} India</p>
    <div className="profile-facts">
      <dl>
        <div><dt>Education</dt><dd>{applicant.education}</dd></div>
        <div><dt>Experience</dt><dd>{experience(applicant.experienceMonths)}</dd></div>
        <div><dt>Previous role</dt><dd>{applicant.previousRole || "No prior role recorded"}</dd></div>
        <div><dt>Industry</dt><dd>{applicant.previousIndustry || "Not recorded"}</dd></div>
        <div><dt>Applied</dt><dd>{date.format(new Date(applicant.applied))}</dd></div>
        {applicant.source && <div><dt>Application source</dt><dd>{applicant.source}</dd></div>}
      </dl>
      <dl>
        <div><dt>Qualification band</dt><dd>{applicant.band}</dd></div>
        <div><dt>Gender</dt><dd>{applicant.gender}</dd></div>
        <div><dt>Age</dt><dd>{applicant.age} years</dd></div>
        <div><dt>Height</dt><dd>{applicant.height === null ? "Not recorded" : applicant.height + " cm"}</dd></div>
        <div><dt>Self-reported background</dt><dd>{applicant.ethnicity}</dd></div>
        {applicant.interviewPanel && <div><dt>Interview panel</dt><dd>{applicant.interviewPanel}</dd></div>}
      </dl>
    </div>
    <div className="profile-scores">
      <Score label="Qualification" value={applicant.qualification} reached />
      <Score label="Work sample" value={applicant.workSample} reached={applicant.stage !== "Application"} />
      <Score label="Interview" value={applicant.interview}
        reached={applicant.stage !== "Application" && applicant.stage !== "Work sample"} />
    </div>
  </section>;
}

const observations = [
  { id: "all", label: "All records", match: (_profile: ApplicantProfile) => true },
  { id: "gap", label: "Assessment gap ≥30", match: ({ workSample, interview }: ApplicantProfile) =>
    workSample !== null && interview !== null && Math.abs(workSample - interview) >= 30 },
  { id: "qualified", label: "Qualification ≥85, no hire", match: ({ qualification, stage }: ApplicantProfile) =>
    qualification >= 85 && stage !== "Hired" },
  { id: "missing", label: "Missing assessment scores", match: ({ stage, workSample, interview }: ApplicantProfile) =>
    stage !== "Application" && (workSample === null || (stage !== "Work sample" && interview === null)) },
] as const;

type LoadState =
  | { status: "loading" | "error" }
  | { status: "ready"; profiles: ApplicantProfile[] };

export default function ApplicantExplorer({ round, label, initialSurname, onClose }: {
  round: RoundId; label: string; initialSurname?: string; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [load, setLoad] = useState<LoadState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState("");
  const [surname, setSurname] = useState(initialSurname);
  const [stage, setStage] = useState<ApplicantStage | "all">("all");
  const [selected, setSelected] = useState<string>();
  const [observation, setObservation] = useState<(typeof observations)[number]["id"]>("all");

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  useEffect(() => {
    const request = new AbortController();
    async function readProfiles() {
      try {
        const response = await fetch(roundAssetPath(round, "profiles.json"), { signal: request.signal });
        if (!response.ok) throw new Error("Profile request failed.");
        const profiles: ApplicantProfile[] = await response.json();
        profiles.sort((a, b) => b.applied.localeCompare(a.applied) || a.name.localeCompare(b.name));
        if (!request.signal.aborted) setLoad({ status: "ready", profiles });
      } catch {
        if (!request.signal.aborted) setLoad({ status: "error" });
      }
    }
    void readProfiles();
    return () => request.abort();
  }, [round, attempt]);

  const profiles = load.status === "ready" ? load.profiles : [];
  const text = query.trim().toLocaleLowerCase("en-IN");
  const searched = profiles.filter((profile) => (!surname || surname === profile.surname) &&
    [profile.name, profile.id, profile.city, profile.region, profile.education, profile.previousRole, profile.source ?? ""]
      .some((field) => field.toLocaleLowerCase("en-IN").includes(text)));
  const matched = observation === "all" ? searched : searched.filter(observations.find(({ id }) => id === observation)!.match);
  const stageCounts = Map.groupBy(matched, (profile) => profile.stage);
  const visible = stage === "all" ? matched : stageCounts.get(stage) ?? [];
  const active = visible.find(({ id }) => id === selected) ?? visible[0];

  return <dialog ref={dialog} className="explorer" aria-labelledby="pool-title" onClose={onClose}
    onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
    <div className="explorer-inner">
      <header className="dialog-heading">
        <div><p className="section-label"><Users size={16} /> {label}</p><h2 id="pool-title">Applicant explorer</h2></div>
        <button type="button" className="icon-button" aria-label="Close applicant explorer"
          onClick={() => dialog.current?.close()}><X size={21} /></button>
      </header>
      {load.status === "loading" && <p className="explorer-status" role="status">Loading applicant profiles…</p>}
      {load.status === "error" && <div className="explorer-status" role="alert">Applicant profiles could not be loaded.{" "}
        <button type="button" className="text-button" onClick={() => {
          setLoad({ status: "loading" });
          setAttempt((value) => value + 1);
        }}>Retry</button>
      </div>}
      {load.status === "ready" && <>
        <section className="explorer-stages" aria-labelledby="stage-heading">
          <div className="stage-heading">
            <h3 id="stage-heading">Furthest stage reached</h3>
            <span>{matched.length} {matched.length === 1 ? "application" : "applications"}</span>
          </div>
          <div className="stage-strip" aria-hidden="true">
            {applicantStages.map(({ id }) => <span key={id} style={{
              flexGrow: stageCounts.get(id)?.length ?? 0,
              background: stageColors[id],
              opacity: stage === "all" || stage === id ? 1 : 0.22,
            }} />)}
          </div>
          <div className="stage-filters" role="group" aria-label="Filter by application stage">
            <button type="button" aria-pressed={stage === "all"} onClick={() => setStage("all")}>
              <span>All stages</span><strong>{matched.length}</strong>
            </button>
            {applicantStages.map(({ id }) => <button key={id} type="button" aria-pressed={stage === id}
              onClick={() => setStage(id)}><StageTag stage={id} /><strong>{stageCounts.get(id)?.length ?? 0}</strong></button>)}
          </div>
        </section>
        {round === "mixed" && <div className="observation-filters" role="group" aria-label="Filter unusual applicant records">
          {observations.map(({ id, label: option, match }) => <button key={id} type="button"
            aria-pressed={observation === id} onClick={() => { setObservation(id); setStage("all"); }}>
            {option} <strong>{id === "all" ? searched.length : searched.filter(match).length}</strong>
          </button>)}
        </div>}
        <div className="explorer-body">
          <section className="applicant-directory" aria-label="Applicant list">
            <div className="explorer-search">
              <Search size={16} aria-hidden="true" />
              <input type="search" aria-label="Search applicants" placeholder="Search name, city, role or ID"
                value={query} onChange={(event) => setQuery(event.target.value)} />
            </div>
            {surname && <button type="button" className="surname-filter"
              aria-label={"Clear last name filter " + surname} onClick={() => setSurname(undefined)}>
              Last name {surname}<X size={13} aria-hidden="true" />
            </button>}
            <p className="directory-count" role="status">{visible.length} {visible.length === 1 ? "profile" : "profiles"} · Newest first</p>
            <ul className="directory-list">{visible.map((profile) => <li key={profile.id}>
              <button type="button" aria-pressed={profile.id === active?.id} onClick={() => setSelected(profile.id)}>
                <span className="directory-person"><strong>{profile.name}</strong><small>{profile.city} · {profile.id}</small></span>
                <StageTag stage={profile.stage} />
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            </li>)}</ul>
          </section>
          {active ? <Profile applicant={active} /> : <p className="explorer-status">No profiles match these filters.</p>}
        </div>
      </>}
    </div>
  </dialog>;
}
