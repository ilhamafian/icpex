"use client";

import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { LetterEmailPreview } from "@/components/LetterEmailPreview";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  lettersForTrackRole,
  POSTGRADUATE_LETTER_LABELS,
  type PostgraduateLetter,
} from "@/schemas/postgraduateLetter";
import type { UserRole } from "@/schemas/userRole";

type Recipient = {
  id: string;
  name: string;
  email: string;
  title: string;
  supervisors: { name: string; email: string }[];
  assignments: { registrationNumber: string; title: string; levelSlot: string }[];
  paperCount: number;
};

type CommitteeRow = {
  name: string;
  email: string;
  role: string;
  certificateUrl: string;
};

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

export function UndergraduateEmailsManager({ role }: { role: UserRole }) {
  const letters = lettersForTrackRole("undergraduate", role);
  const [letter, setLetter] = useState<PostgraduateLetter>(letters[0]);
  const [competitionName, setCompetitionName] = useState("");
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [whatsAppUrl, setWhatsAppUrl] = useState("");
  const [headJudgeName, setHeadJudgeName] = useState("");
  const [sessionDate, setSessionDate] = useState("");
  const [sessionTime, setSessionTime] = useState("");
  const [meetingUrl, setMeetingUrl] = useState("");
  const [evaluationFormUrl, setEvaluationFormUrl] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState("");
  const [reference, setReference] = useState("");
  const [formUrl, setFormUrl] = useState("");
  const [formDue, setFormDue] = useState("");
  const [correctionBy, setCorrectionBy] = useState("");
  const [reviewFormUrl, setReviewFormUrl] = useState("");
  const [deadline, setDeadline] = useState("");
  const [certificateUrls, setCertificateUrls] = useState<Record<string, string>>({});
  const [medals, setMedals] = useState<Record<string, "Gold" | "Silver" | "Bronze">>({});
  const [specialAwards, setSpecialAwards] = useState<Record<string, string>>({});
  const [awardNames, setAwardNames] = useState<Record<string, string>>({});
  const [prizes, setPrizes] = useState<Record<string, string>>({});
  const [committee, setCommittee] = useState<CommitteeRow[]>([
    { name: "", email: "", role: "", certificateUrl: "" },
  ]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/undergraduate-emails?letter=${letter}`)
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(
            typeof data.error === "string" ? data.error : "Could not load recipients."
          );
        }
        return data as { competitionName: string; recipients: Recipient[] };
      })
      .then((data) => {
        if (cancelled) return;
        setCompetitionName(data.competitionName);
        setRecipients(data.recipients);
        const selectAll =
          letter === "welcome" ||
          letter === "arrangements" ||
          letter === "honorarium" ||
          letter === "review-guidelines";
        setSelected(
          Object.fromEntries(data.recipients.map((row) => [row.id, selectAll]))
        );
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setRecipients([]);
        setCompetitionName("");
        toast.error(error instanceof Error ? error.message : "Could not load recipients.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [letter]);

  function chosenIds() {
    return recipients.filter((row) => selected[row.id]).map((row) => row.id);
  }

  async function send() {
    setSending(true);
    try {
      const response = await fetch("/api/undergraduate-emails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload()),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        toast.error(typeof data.error === "string" ? data.error : "The email could not be sent.");
        return;
      }
      toast.success(
        typeof data.warning === "string"
          ? data.warning
          : `Sent ${data.sent} email${data.sent === 1 ? "" : "s"}.`
      );
    } catch {
      toast.error("The email could not be sent.");
    } finally {
      setSending(false);
    }
  }

  function payload() {
    const recipientIds = chosenIds();
    if (letter === "welcome") {
      return { letter, whatsAppUrl, headJudgeName, recipientIds };
    }
    if (letter === "arrangements") {
      return {
        letter,
        sessionDate,
        sessionTime,
        meetingUrl,
        evaluationFormUrl,
        recipientIds,
      };
    }
    if (letter === "honorarium") {
      return {
        letter,
        amount,
        status,
        reference,
        formUrl,
        formDue,
        recipientIds,
      };
    }
    if (letter === "judge-certificate" || letter === "reviewer-certificate") {
      return {
        letter,
        correctionBy,
        rows: recipientIds.map((id) => ({
          id,
          certificateUrl: certificateUrls[id] ?? "",
        })),
      };
    }
    if (letter === "review-guidelines") {
      return { letter, reviewFormUrl, deadline, recipientIds };
    }
    if (letter === "participant-certificate") {
      return {
        letter,
        correctionBy,
        rows: recipientIds.map((id) => ({
          id,
          certificateUrl: certificateUrls[id] ?? "",
          medal: medals[id] ?? "Gold",
          specialAward: specialAwards[id] ?? "",
        })),
      };
    }
    if (letter === "prize") {
      return {
        letter,
        formUrl,
        formDue,
        rows: recipientIds.map((id) => ({
          id,
          awardName: awardNames[id] ?? "",
          prize: prizes[id] ?? "",
        })),
      };
    }
    return {
      letter: "committee" as const,
      correctionBy,
      rows: committee,
    };
  }

  const showPeople = letter !== "committee";
  const samplePerson =
    letter === "committee"
      ? (() => {
          const row = committee.find((item) => item.email.trim() || item.name.trim());
          return row
            ? {
                name: row.name,
                email: row.email,
                certificateUrl: row.certificateUrl,
                committeeRole: row.role,
              }
            : null;
        })()
      : (() => {
          const row = recipients.find((item) => selected[item.id]) ?? recipients[0];
          return row
            ? {
                name: row.name,
                email: row.email,
                certificateUrl: certificateUrls[row.id] ?? "",
                medal: medals[row.id],
                specialAward: specialAwards[row.id],
                awardName: awardNames[row.id],
                prize: prizes[row.id],
                researchTitle: row.title,
                paperCount: row.paperCount,
                assignments: row.assignments,
              }
            : null;
        })();

  function updateCommittee(index: number, patch: Partial<CommitteeRow>) {
    setCommittee((current) =>
      current.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row))
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Undergraduate emails</CardTitle>
        <CardDescription>
          {competitionName
            ? `Letters for ${competitionName}. Recipients are undergraduate only.`
            : "Letters for the current undergraduate competition."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 [&_input]:border-border [&_input]:bg-white [&_select]:border-border [&_select]:bg-white">
        <Field label="Letter">
          {letters.length === 1 ? (
            <p className="flex h-9 items-center rounded-3xl border border-border bg-white px-3 text-sm">
              {POSTGRADUATE_LETTER_LABELS[letter]}
            </p>
          ) : (
            <select
              className="h-9 w-full rounded-3xl border border-border bg-white px-3 text-sm"
              value={letter}
              onChange={(event) => setLetter(event.target.value as PostgraduateLetter)}
            >
              {letters.map((value) => (
                <option key={value} value={value}>
                  {POSTGRADUATE_LETTER_LABELS[value]}
                </option>
              ))}
            </select>
          )}
        </Field>

        {letter === "welcome" ? (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="WhatsApp group link">
              <Input value={whatsAppUrl} onChange={(event) => setWhatsAppUrl(event.target.value)} />
            </Field>
            <Field label="Head judge name">
              <Input value={headJudgeName} onChange={(event) => setHeadJudgeName(event.target.value)} />
            </Field>
          </div>
        ) : null}

        {letter === "arrangements" ? (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Judging date">
              <Input value={sessionDate} onChange={(event) => setSessionDate(event.target.value)} placeholder="24 – 25 March 2027" />
            </Field>
            <Field label="Time">
              <Input value={sessionTime} onChange={(event) => setSessionTime(event.target.value)} placeholder="9:00 am – 5:00 pm" />
            </Field>
            <Field label="Online judging link">
              <Input value={meetingUrl} onChange={(event) => setMeetingUrl(event.target.value)} />
            </Field>
            <Field label="Evaluation form link">
              <Input value={evaluationFormUrl} onChange={(event) => setEvaluationFormUrl(event.target.value)} />
            </Field>
          </div>
        ) : null}

        {letter === "honorarium" ? (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Honorarium">
              <Input value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="RM200.00" />
            </Field>
            <Field label="Status">
              <Input value={status} onChange={(event) => setStatus(event.target.value)} placeholder="To be processed" />
            </Field>
            <Field label="Payment reference">
              <Input value={reference} onChange={(event) => setReference(event.target.value)} />
            </Field>
            <Field label="Payment-details form link">
              <Input value={formUrl} onChange={(event) => setFormUrl(event.target.value)} />
            </Field>
            <Field label="Form due date">
              <Input value={formDue} onChange={(event) => setFormDue(event.target.value)} />
            </Field>
          </div>
        ) : null}

        {letter === "review-guidelines" ? (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Review form link">
              <Input value={reviewFormUrl} onChange={(event) => setReviewFormUrl(event.target.value)} />
            </Field>
            <Field label="Deadline">
              <Input value={deadline} onChange={(event) => setDeadline(event.target.value)} />
            </Field>
          </div>
        ) : null}

        {letter === "prize" ? (
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Payment-details form link">
              <Input value={formUrl} onChange={(event) => setFormUrl(event.target.value)} />
            </Field>
            <Field label="Form due date">
              <Input value={formDue} onChange={(event) => setFormDue(event.target.value)} />
            </Field>
          </div>
        ) : null}

        {letter === "judge-certificate" ||
        letter === "reviewer-certificate" ||
        letter === "participant-certificate" ||
        letter === "committee" ? (
          <Field label="Report corrections by">
            <Input value={correctionBy} onChange={(event) => setCorrectionBy(event.target.value)} />
          </Field>
        ) : null}

        <LetterEmailPreview
          letter={letter}
          fields={{
            competitionName,
            trackLabel: "Undergraduate",
            recipientName: samplePerson?.name,
            recipientEmail: samplePerson?.email,
            whatsAppUrl,
            headJudgeName,
            sessionDate,
            sessionTime,
            meetingUrl,
            evaluationFormUrl,
            amount,
            status,
            reference,
            formUrl,
            formDue,
            correctionBy,
            reviewFormUrl,
            deadline,
            certificateUrl: samplePerson?.certificateUrl,
            medal: samplePerson && "medal" in samplePerson ? samplePerson.medal : undefined,
            specialAward:
              samplePerson && "specialAward" in samplePerson
                ? samplePerson.specialAward
                : undefined,
            awardName:
              samplePerson && "awardName" in samplePerson
                ? samplePerson.awardName
                : undefined,
            prize:
              samplePerson && "prize" in samplePerson ? samplePerson.prize : undefined,
            researchTitle:
              samplePerson && "researchTitle" in samplePerson
                ? samplePerson.researchTitle
                : undefined,
            paperCount:
              samplePerson && "paperCount" in samplePerson
                ? samplePerson.paperCount
                : undefined,
            assignments:
              samplePerson && "assignments" in samplePerson
                ? samplePerson.assignments
                : undefined,
            committeeRole:
              samplePerson && "committeeRole" in samplePerson
                ? samplePerson.committeeRole
                : undefined,
          }}
        />

        {showPeople ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted-foreground">
              {loading
                ? "Loading recipients…"
                : recipients.length === 0
                  ? "No recipients for this letter yet."
                  : `${recipients.filter((row) => selected[row.id]).length} of ${recipients.length} selected.`}
            </p>
            <div className="overflow-x-auto rounded-2xl ring-1 ring-foreground/10">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left">
                  <tr>
                    <th className="px-3 py-2" />
                    <th className="px-3 py-2 font-medium">Name</th>
                    <th className="px-3 py-2 font-medium">Email</th>
                    <th className="px-3 py-2 font-medium">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {recipients.map((row) => (
                    <tr key={row.id} className="border-t border-foreground/10 align-top">
                      <td className="px-3 py-2">
                        <Checkbox
                          checked={Boolean(selected[row.id])}
                          onCheckedChange={(checked) =>
                            setSelected((current) => ({ ...current, [row.id]: checked === true }))
                          }
                        />
                      </td>
                      <td className="px-3 py-2">{row.name}</td>
                      <td className="px-3 py-2">{row.email}</td>
                      <td className="px-3 py-2">
                        <RecipientDetails
                          letter={letter}
                          row={row}
                          certificateUrl={certificateUrls[row.id] ?? ""}
                          medal={medals[row.id] ?? "Gold"}
                          specialAward={specialAwards[row.id] ?? ""}
                          awardName={awardNames[row.id] ?? ""}
                          prize={prizes[row.id] ?? ""}
                          onCertificateUrl={(value) =>
                            setCertificateUrls((current) => ({ ...current, [row.id]: value }))
                          }
                          onMedal={(value) =>
                            setMedals((current) => ({ ...current, [row.id]: value }))
                          }
                          onSpecialAward={(value) =>
                            setSpecialAwards((current) => ({ ...current, [row.id]: value }))
                          }
                          onAwardName={(value) =>
                            setAwardNames((current) => ({ ...current, [row.id]: value }))
                          }
                          onPrize={(value) =>
                            setPrizes((current) => ({ ...current, [row.id]: value }))
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {committee.map((row, index) => (
              <div key={index} className="grid gap-2 md:grid-cols-4">
                <Input
                  placeholder="Name"
                  value={row.name}
                  onChange={(event) => updateCommittee(index, { name: event.target.value })}
                />
                <Input
                  placeholder="Email"
                  value={row.email}
                  onChange={(event) => updateCommittee(index, { email: event.target.value })}
                />
                <Input
                  placeholder="Role"
                  value={row.role}
                  onChange={(event) => updateCommittee(index, { role: event.target.value })}
                />
                <Input
                  placeholder="Certificate link"
                  value={row.certificateUrl}
                  onChange={(event) =>
                    updateCommittee(index, { certificateUrl: event.target.value })
                  }
                />
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setCommittee((current) => [
                  ...current,
                  { name: "", email: "", role: "", certificateUrl: "" },
                ])
              }
            >
              Add member
            </Button>
          </div>
        )}

        <div>
          <Button type="button" disabled={sending || loading} onClick={() => void send()}>
            {sending ? "Sending…" : "Send emails"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function RecipientDetails({
  letter,
  row,
  certificateUrl,
  medal,
  specialAward,
  awardName,
  prize,
  onCertificateUrl,
  onMedal,
  onSpecialAward,
  onAwardName,
  onPrize,
}: {
  letter: PostgraduateLetter;
  row: Recipient;
  certificateUrl: string;
  medal: "Gold" | "Silver" | "Bronze";
  specialAward: string;
  awardName: string;
  prize: string;
  onCertificateUrl: (value: string) => void;
  onMedal: (value: "Gold" | "Silver" | "Bronze") => void;
  onSpecialAward: (value: string) => void;
  onAwardName: (value: string) => void;
  onPrize: (value: string) => void;
}) {
  if (letter === "arrangements") {
    return (
      <span>
        {row.assignments.length} presentation{row.assignments.length === 1 ? "" : "s"}
      </span>
    );
  }
  if (letter === "review-guidelines") {
    return (
      <span>
        {row.paperCount} paper{row.paperCount === 1 ? "" : "s"}
      </span>
    );
  }
  if (letter === "judge-certificate" || letter === "reviewer-certificate") {
    return (
      <Input
        placeholder="Certificate link"
        value={certificateUrl}
        onChange={(event) => onCertificateUrl(event.target.value)}
      />
    );
  }
  if (letter === "participant-certificate") {
    return (
      <div className="flex min-w-64 flex-col gap-2">
        <span>{row.title}</span>
        {row.supervisors.length > 0 ? (
          <span className="text-muted-foreground">
            Supervisors: {row.supervisors.map((supervisor) => supervisor.name).join(", ")}
          </span>
        ) : null}
        <select
          className="h-9 rounded-3xl border border-border bg-white px-3 text-sm"
          value={medal}
          onChange={(event) => onMedal(event.target.value as "Gold" | "Silver" | "Bronze")}
        >
          <option value="Gold">Gold</option>
          <option value="Silver">Silver</option>
          <option value="Bronze">Bronze</option>
        </select>
        <Input
          placeholder="Special award, or leave blank"
          value={specialAward}
          onChange={(event) => onSpecialAward(event.target.value)}
        />
        <Input
          placeholder="Certificate link"
          value={certificateUrl}
          onChange={(event) => onCertificateUrl(event.target.value)}
        />
      </div>
    );
  }
  if (letter === "prize") {
    return (
      <div className="flex min-w-64 flex-col gap-2">
        <span>{row.title}</span>
        <Input
          placeholder="Award name"
          value={awardName}
          onChange={(event) => onAwardName(event.target.value)}
        />
        <Input
          placeholder="Prize, e.g. RM300"
          value={prize}
          onChange={(event) => onPrize(event.target.value)}
        />
      </div>
    );
  }
  return <span>{row.title}</span>;
}
