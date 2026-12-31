"use client";
import { useState, useEffect, useRef } from "react";
import {
  openTeam,
  saveTeam,
  renameTeam,
  payTeam,
  refreshTeam,
  submitReference,
} from "./actions";
import {
  paymentClose,
  deadlineLabel,
  paymentClosed,
  teamNameSchema,
  tracks,
  ownProblem,
  trackLabel,
  choose,
  phonePattern,
  validate,
  type Team,
} from "./rules";
import { paymentQR } from "./qr";
import {
  type DraftFields,
  canResume,
  draftKey,
  lastTeam,
  readDraft,
} from "./draft";
import { prepareSound, sound } from "../effects";

export default function Form({
  practice,
  teams,
  ready,
  initiallyClosed,
}: {
  practice: boolean;
  teams: { name: string; size: number }[];
  ready: boolean;
  initiallyClosed: boolean;
}) {
  const [name, setName] = useState(practice ? teams[0].name : ""),
    [code, setCode] = useState(""),
    [team, setTeam] = useState<Team | null>(null);
  const [step, setStep] = useState(0),
    [names, setNames] = useState<string[]>([]),
    [phone, setPhone] = useState(""),
    [email, setEmail] = useState(""),
    [track, setTrack] = useState("");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [returned, setReturned] = useState(false);
  useEffect(
    () => setReturned(new URLSearchParams(location.search).has("return")),
    [],
  );
  const [previewQR, setPreviewQR] = useState(false);
  const [reference, setReference] = useState("");
  const size = team?.original.length ?? 0;
  const [closed, setClosed] = useState(initiallyClosed);
  const [expired, setExpired] = useState(false);
  const expires = team?.expires;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function update() {
      clearTimeout(timer);
      const now = Date.now();
      const end = initiallyClosed || paymentClosed(now);
      setClosed(end);
      setExpired(!!expires && now >= expires);
      if (!end) {
        const next =
          expires && expires > now
            ? Math.min(expires, paymentClose)
            : paymentClose;
        timer = setTimeout(update, Math.min(next - now, 86400000));
      }
    }
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [initiallyClosed, expires]);
  const manual = team?.status === "Pending" && team.method === "manual";
  const canSubmit = manual && (practice || (!closed && !expired));
  const [slots, setSlots] = useState<Record<string, number>>({});
  useEffect(() => {
    if (practice || step !== 2) return;
    let timer: ReturnType<typeof setTimeout>;
    let controller: AbortController | undefined;
    async function update() {
      clearTimeout(timer);
      controller?.abort();
      if (document.hidden) return;
      const request = new AbortController();
      controller = request;
      try {
        const response = await fetch("/api/track-availability", {
          signal: request.signal,
          credentials: "omit",
        });
        if (response.ok) {
          const counts = await response.json();
          if (!request.signal.aborted) setSlots(counts);
        }
      } catch {
        // Checkout always verifies capacity, even if the display is offline.
      } finally {
        if (!request.signal.aborted)
          timer = setTimeout(update, 15000 + Math.random() * 5000);
      }
    }
    void update();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", update);
    };
  }, [practice, step]);
  const [teamName, setTeamName] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const key = draftKey(practice, name);
  function restore(values: DraftFields) {
    setNames(values.names);
    setPhone(values.phone);
    setEmail(values.email);
    setTrack(values.track);
    setTeamName(values.teamName);
    setStep(values.step);
    setRenaming(values.renaming);
  }
  useEffect(() => {
    if (practice) {
      const saved = readDraft(draftKey(true, teams[0].name));
      if (
        saved?.demo?.original.length === teams[0].size &&
        saved.fields?.size === teams[0].size &&
        saved.fields.names.length === teams[0].size &&
        (!saved.demo.response ||
          saved.demo.response.members.length === teams[0].size)
      ) {
        setTeam(saved.demo);
        restore(saved.fields);
        setReference(saved.reference ?? "");
      }
      return;
    }
    try {
      for (const stored of Object.keys(localStorage)) {
        if (stored.startsWith("singularity:team:v1:")) readDraft(stored);
      }
      const last = localStorage.getItem(lastTeam);
      if (last && teams.some((t) => t.name === last)) setName(last);
    } catch {
      setStorageError(true);
    }
  }, [practice, teams]);

  useEffect(() => {
    if (!team) return;
    const values = {
      names,
      size,
      phone,
      email,
      track,
      teamName,
      step,
      renaming,
    };
    const meta = { saved: Date.now(), revision: team.revision };
    try {
      if (practice) {
        localStorage.setItem(
          key,
          JSON.stringify({ ...meta, fields: values, demo: team, reference }),
        );
      } else {
        localStorage.setItem(lastTeam, name);
        // Server-saved rosters and payment state are always reloaded after sign-in.
        if (step < 3 && !team.status)
          localStorage.setItem(
            key,
            JSON.stringify({ ...meta, fields: values }),
          );
        else if (renaming)
          localStorage.setItem(
            key,
            JSON.stringify({ ...meta, rename: teamName }),
          );
        else localStorage.removeItem(key);
        if (team.reservation) {
          const refKey = "singularity:reference:" + team.reservation;
          if (
            team.status === "Pending" &&
            team.method === "manual" &&
            reference
          )
            sessionStorage.setItem(refKey, reference);
          else sessionStorage.removeItem(refKey);
        }
      }
    } catch {
      setStorageError(true);
    }
  }, [
    key,
    name,
    practice,
    team,
    names,
    size,
    phone,
    email,
    track,
    teamName,
    step,
    renaming,
    reference,
  ]);

  function closeTeam() {
    try {
      localStorage.removeItem(key);
      if (!practice && localStorage.getItem(lastTeam) === name)
        localStorage.removeItem(lastTeam);
      if (team?.reservation)
        sessionStorage.removeItem("singularity:reference:" + team.reservation);
    } catch {
      /* Closing still works if storage is disabled. */
    }
    if (practice) location.reload();
    else location.replace("/singularity-hack");
  }
  const meter = useRef<HTMLDivElement>(null);
  const problem = useRef<HTMLParagraphElement>(null);
  const [search, setSearch] = useState("");
  const matches = teams.filter((t) =>
    t.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  useEffect(() => {
    if (error) {
      problem.current?.scrollIntoView({ block: "nearest" });
    } else if (step && window.matchMedia?.("(max-width: 640px)").matches) {
      meter.current?.scrollIntoView({ block: "start" });
    }
  }, [step, renaming, team?.status, error]);
  const chosenName = teamName.trim().replace(/\s+/g, " ") || name;
  const entry = {
    ...(chosenName !== name && { teamName: chosenName }),
    members: names.slice(0, size),
    phone,
    email,
    track,
  };
  function load(data: Team) {
    setTeam(data);
    const r = data.response;
    setTeamName(r?.teamName ?? name);
    setNames(
      r
        ? [
            ...r.members,
            ...data.original.filter((n) => !r.members.includes(n)),
          ].slice(0, data.original.length)
        : data.original,
    );

    setPhone(r?.phone ?? "");
    setEmail(r?.email ?? "");
    setTrack(r?.track ?? "");
    setStep(
      r && (data.status || r.members.length === data.original.length) ? 3 : 1,
    );
    if (data.status === "Confirmed") sound(4, 4, true);
    else sound(1, 4);
  }
  async function forward() {
    prepareSound();
    setError("");
    setBusy(true);
    try {
      if (!team) {
        if (practice) {
          if (code !== "4242") return setError("Use 4242 for the demo team.");
          load({
            original: [
              "Asha Rao",
              "Kabir Shah",
              "Mira Sen",
              "Dev Kapoor",
            ].slice(0, teams[0].size),
            revision: 0,
            response: null,
          });
          setEmail("demo@example.test");
          setPhone("9000000000");
          return;
        }
        const result = await openTeam(name, code);
        if (!result)
          return setError(
            "Check your team and four-digit code. After five incorrect attempts, wait 15 minutes.",
          );
        load(result);
        const saved = readDraft(key);
        if (saved?.fields && canResume(result, saved)) restore(saved.fields);
        else if (
          saved?.revision === result.revision &&
          saved.rename !== undefined &&
          result.response
        ) {
          setTeamName(saved.rename);
          setRenaming(true);
        }
        if (
          result.status === "Pending" &&
          result.method === "manual" &&
          result.reservation
        ) {
          try {
            setReference(
              sessionStorage.getItem(
                "singularity:reference:" + result.reservation,
              ) ?? "",
            );
          } catch {
            setStorageError(true);
          }
        }
        return;
      }
      if (
        (step === 1 || renaming) &&
        chosenName !== name &&
        !teamNameSchema.safeParse(chosenName).success
      )
        return setError(
          "Enter a team name with at least one letter or number.",
        );
      if (renaming && team.response) {
        const message = practice
          ? ""
          : await renameTeam(name, code, team.revision, chosenName);
        if (message) return setError(message);
        setTeam({
          ...team,
          revision: team.revision + 1,
          response: { ...team.response, teamName: chosenName },
        });
        setTeamName(chosenName);
        setRenaming(false);
        return;
      }
      if (step === 1) {
        if (!validate({ ...entry, track: tracks[0] }, team.original.length))
          return setError(
            "Enter a valid email, mobile number and a different full name for each participant.",
          );
        sound(2, 4);
        setStep(2);
        return;
      }
      if (step === 2) {
        const message = practice
          ? ""
          : await saveTeam(name, code, team.revision, entry);
        if (message) {
          setStep(1);
          return setError(message);
        }
        setTeam({ ...team, revision: team.revision + 1, response: entry });
        setStep(3);
        sound(3, 4);
        return;
      }
      if (practice) {
        if (!team.status) {
          setPreviewQR(false);
          setTeam({ ...team, status: "Pending", method: "manual" });
        } else if (team.status === "Pending") {
          if (!/^\d{12}$/.test(reference))
            return setError("Use the 12-digit demo reference 123456789012.");
          setTeam({ ...team, status: "Review" });
        } else if (team.status === "Review") {
          setTeam({ ...team, status: "Confirmed" });
          sound(4, 4, true);
        }
        return;
      }
      if (team.status === "Pending" || team.status === "Review") {
        if (canSubmit) {
          const message = await submitReference(name, code, reference);
          if (message) return setError(message);
          setReference("");
          setTeam({ ...team, status: "Review" });
          return;
        }
        const result = await refreshTeam(name, code);
        if (result) load(result);
        return;
      }
      const payment = await payTeam(name, code, team.revision);
      if (!payment) {
        const result = await openTeam(name, code);
        if (result) load(result);
        return setError(
          "Payment unavailable or roster changed. Check the latest status.",
        );
      }
      setTeam({
        ...team,
        status: "Pending",
        method: "manual",
        ...payment,
      });
    } catch {
      setError(
        "Could not connect. Reopen your team to check the latest status.",
      );
    } finally {
      setBusy(false);
    }
  }
  const nameField = (
    <>
      <label>
        Team name (optional)
        <input
          maxLength={120}
          value={teamName}
          placeholder={name}
          onChange={(e) => setTeamName(e.target.value)}
        />
      </label>
      <p>
        Sign in with {name} and your original code. Clear this field to restore
        the registered name.
      </p>
    </>
  );
  const paid = team?.status === "Confirmed",
    pending = team?.status === "Pending" || team?.status === "Review";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) void forward();
      }}
    >
      {practice && (
        <p className="demo-note">
          Demo only · Registration and review are simulated. Do not send money.
        </p>
      )}
      {!paid && team?.status !== "Review" && (
        <aside className="deadline">
          {closed ? (
            <>
              <b>Payment deadline passed</b>
              <p>
                Payments closed on {deadlineLabel}. If you paid or requested an
                extension, contact the organising team. Do not pay again.
              </p>
            </>
          ) : (
            <>
              <b>Pay by {deadlineLabel}</b>
              <p>
                Submit your UPI reference by then to secure your spot. If you
                need an extension, contact the organising team before the
                deadline. Unpaid spots may go to waitlisted teams.
              </p>
            </>
          )}
        </aside>
      )}
      {storageError ? (
        <p role="alert">
          Browser storage unavailable. Keep this tab open until you finish.
        </p>
      ) : team && (practice || step < 3 || renaming) ? (
        <p className="draft-note">
          Draft saved on this device for up to 24 hours.{" "}
          {practice ? "Reset demo clears it." : "Close team clears it."}
        </p>
      ) : null}
      <div className="meter" ref={meter}>
        {["Team", "Members", "Track", "Payment"].map((label, i) => (
          <span
            key={label}
            aria-current={step === i ? "step" : undefined}
            className={step >= i ? "lit" : ""}
          >
            {label}
          </span>
        ))}
      </div>
      <fieldset key={step} disabled={busy}>
        {!team ? (
          <>
            <h2>Find your team</h2>
            <p>
              {practice
                ? "Use code 4242 to try the form."
                : returned
                  ? "Reopen your team to check your payment."
                  : name
                    ? "Enter your private code to open this team and resume any saved draft."
                    : "Use the private code your organiser shared with your team."}
            </p>
            {teams.length > 10 && (
              <label>
                Find by name
                <input
                  type="search"
                  autoComplete="off"
                  value={search}
                  placeholder="Filter registered teams"
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setName("");
                    setCode("");
                  }}
                />
              </label>
            )}
            <label>
              Registered team
              <select
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setSearch("");
                  try {
                    if (e.target.value)
                      localStorage.setItem(lastTeam, e.target.value);
                    else localStorage.removeItem(lastTeam);
                  } catch {
                    setStorageError(true);
                  }
                  setCode("");
                }}
              >
                <option value="" disabled={practice}>
                  {matches.length
                    ? matches.length === 1
                      ? "Select your team"
                      : `Select one of ${matches.length} teams`
                    : "No matches. Try another name."}
                </option>
                {matches.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name} · {t.size} members
                  </option>
                ))}
              </select>
            </label>
            <label>
              Team code
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]{4}"
                maxLength={4}
                minLength={4}
                autoComplete="off"
                required
                value={code}
                placeholder="Enter your 4-digit code"
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              />
            </label>
          </>
        ) : (
          <>
            <h2>{step === 2 ? chosenName : team.response?.teamName || name}</h2>
            {renaming ? (
              nameField
            ) : step === 1 ? (
              <>
                {nameField}
                <p>
                  <b>Fixed team size · {size} members</b>
                </p>
                <p>
                  Keep exactly {size} people, including your leader. Use Swap to
                  change roles or type a replacement’s name. You cannot add or
                  remove members.
                </p>
                {entry.members.map((member, i) => (
                  <div key={i} className="roster-row">
                    <label>
                      {i === 0 ? "Team leader" : "Member " + (i + 1)}
                      <input
                        required
                        maxLength={100}
                        value={member}
                        placeholder="Full name"
                        onChange={(e) =>
                          setNames(
                            names.map((v, j) => (i === j ? e.target.value : v)),
                          )
                        }
                      />
                    </label>
                    <select
                      aria-label={"Swap member " + (i + 1)}
                      value=""
                      onChange={(e) =>
                        setNames(choose(names, i, e.target.value))
                      }
                    >
                      <option value="" disabled>
                        Swap
                      </option>
                      {Array.from(new Set([...team.original, ...names]))
                        .filter((n) => n && n !== member)
                        .map((n) => (
                          <option key={n}>{n}</option>
                        ))}
                    </select>
                  </div>
                ))}
                <label>
                  Leader’s mobile number
                  <input
                    type="tel"
                    autoComplete="tel"
                    required
                    pattern={phonePattern}
                    title="10-digit Indian mobile number, optionally prefixed with +91"
                    placeholder="10-digit mobile number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </label>
                <label>
                  Leader’s email
                  <input
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
              </>
            ) : step === 2 ? (
              <>
                <p>Choose your hackathon track</p>
                <p>{ownProblem}</p>
                {tracks.map((t) => (
                  <label className="track" key={t}>
                    <input
                      type="radio"
                      required
                      name="track"
                      disabled={!practice && (slots[t] === 0 || !paymentQR[t])}
                      checked={track === t}
                      onChange={() => setTrack(t)}
                    />
                    <span>
                      {trackLabel(t)}
                      <span className="availability">
                        {!practice && !paymentQR[t]
                          ? "Awaiting payment QR"
                          : !practice && slots[t] === 0
                            ? "Full"
                            : (practice || slots[t] != null) &&
                              `${practice ? 20 : slots[t]}/20 available`}
                      </span>
                    </span>
                  </label>
                ))}
                <p>Confirming {size} participants</p>
                <ol>
                  {entry.members.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ol>
              </>
            ) : (
              <>
                <h3>
                  {paid
                    ? "Payment confirmed"
                    : team.status === "Pending"
                      ? team.method === "manual"
                        ? closed
                          ? "Payment closed"
                          : expired
                            ? "Reservation expired"
                            : "Complete payment"
                        : "Verifying PayU payment"
                      : team.status === "Review"
                        ? "Payment under review"
                        : "Roster saved"}
                </h3>
                {paid && (
                  <p>
                    The organisers will add your team leader to the official
                    Finalists WhatsApp group. The leader can then add the rest
                    of the team.
                  </p>
                )}
                {(paid || team.status === "Review") && (
                  <p role="status">
                    {!paid &&
                      "We’ve received your payment reference. Please don’t pay again. "}
                    Please wait for an email from Builderbase with your next
                    steps. No ticket will be issued for Singularity 2.0 from
                    this platform
                  </p>
                )}
                <p>
                  {trackLabel(track)} · {size} participants
                </p>
                <ol>
                  {entry.members.map((n, i) => (
                    <li key={n}>
                      {n}
                      {!i && " · Leader"}
                    </li>
                  ))}
                </ol>
                <p>
                  {email} · {phone}
                </p>
                {manual && expired && !closed && (
                  <p role="alert">
                    Your reservation expired. If you paid, contact the
                    organising team and do not pay again. Otherwise, refresh
                    your status to start again.
                  </p>
                )}
                {canSubmit && paymentQR[track] && (
                  <div className="checkout">
                    {practice ? (
                      <>
                        <p>
                          Use sample reference <b>123456789012</b> to try the
                          review process.
                        </p>
                        <p role="alert">
                          This is the real ₹1,000 UPI QR for {trackLabel(track)}
                          . Approving the payment in your UPI app sends real
                          money. Do not pay during the demo.
                        </p>
                        <button
                          type="button"
                          disabled={closed}
                          aria-expanded={previewQR}
                          onClick={() => setPreviewQR(!previewQR)}
                        >
                          {previewQR ? "Hide real UPI QR" : "Show real UPI QR"}
                        </button>
                      </>
                    ) : (
                      <p>
                        Pay ₹1,000 and enter the correct 12-digit UPI
                        transaction ID or reference number. This is required for
                        verification. Your spot is held for up to 15 minutes,
                        ending at the payment deadline if sooner. If you already
                        paid, do not pay again.
                      </p>
                    )}
                    {!closed && (!practice || previewQR) && (
                      <img
                        src={paymentQR[track]}
                        alt={trackLabel(track) + " payment QR"}
                        width={292}
                        height={292}
                        className="payment-qr"
                      />
                    )}
                    {!practice && (
                      <a
                        className="save-qr"
                        href={paymentQR[track]}
                        download={`Singularity-${trackLabel(track)}.png`}
                      >
                        Save QR to phone ↓
                      </a>
                    )}
                    <label>
                      UPI transaction ID / reference number (required)
                      <input
                        required
                        pattern="[0-9]{12}"
                        title="Enter exactly 12 digits"
                        value={reference}
                        placeholder="12-digit UPI reference"
                        autoComplete="off"
                        onChange={(e) =>
                          setReference(e.target.value.replace(/\D/g, ""))
                        }
                        onPaste={(e) => {
                          const digits = e.clipboardData
                            .getData("text")
                            .replace(/[\s-]/g, "");
                          if (/^\d{12}$/.test(digits)) {
                            e.preventDefault();
                            setReference(digits);
                          }
                        }}
                        inputMode="numeric"
                        maxLength={12}
                      />
                    </label>
                  </div>
                )}
                {practice && team.status === "Review" && (
                  <div>
                    <h3>Demo organiser review</h3>
                    <p>
                      {chosenName} · {trackLabel(track)} · ₹1,000 · Reference{" "}
                      {reference}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setTeam({ ...team, status: undefined, method: null });
                        setReference("");
                        setError(
                          "Demo payment rejected. The reservation was released. You can try again.",
                        );
                      }}
                    >
                      Simulate rejection
                    </button>
                  </div>
                )}
                {!practice && !team.status && !ready && (
                  <p>Payment is still due. Contact the organiser.</p>
                )}
                {team.status === "Pending" && team.method !== "manual" && (
                  <p>
                    Check the status before trying again. If it stays pending,
                    contact the organiser.
                  </p>
                )}
                <div className="team-actions">
                  <button
                    type="button"
                    onClick={() => {
                      setTeamName(team.response?.teamName || name);
                      setError("");
                      setRenaming(true);
                    }}
                  >
                    Change team name
                  </button>
                  {!team.status && (!closed || practice) && (
                    <button
                      type="button"
                      onClick={() => {
                        setError("");
                        setStep(1);
                      }}
                    >
                      Edit roster
                    </button>
                  )}
                </div>
              </>
            )}
          </>
        )}
        <div className="fee">
          <span>{practice ? "Simulated fee" : "Team fee · UPI"}</span>
          <strong>₹1,000 {paid ? "paid" : ""}</strong>
        </div>
        {error && (
          <p ref={problem} role="alert">
            {error}
          </p>
        )}
        <div className="buttons">
          {team && (
            <button
              type="button"
              onClick={() => {
                setError("");
                if (renaming) {
                  setTeamName(team.response?.teamName || name);
                  setRenaming(false);
                } else if (step === 2) setStep(1);
                else closeTeam();
              }}
            >
              {renaming
                ? "Cancel"
                : step === 2
                  ? "Back"
                  : practice
                    ? "Reset demo"
                    : "Close team"}
            </button>
          )}
          {(renaming ||
            step !== 3 ||
            pending ||
            (!team?.status && (practice || (ready && !closed)))) && (
            <button className="advance" type="submit">
              {busy
                ? "Please wait…"
                : renaming
                  ? "Save team name"
                  : [
                      "Open team →",
                      "Choose track →",
                      "Save roster →",
                      practice
                        ? team?.status === "Review"
                          ? "Simulate approval →"
                          : team?.status === "Pending"
                            ? "Submit payment for review"
                            : "Simulate payment →"
                        : pending
                          ? canSubmit
                            ? "Submit payment for review"
                            : "Refresh payment status"
                          : "Pay ₹1,000 →",
                    ][step]}
            </button>
          )}
        </div>
      </fieldset>
    </form>
  );
}
