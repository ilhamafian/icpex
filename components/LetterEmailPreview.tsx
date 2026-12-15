"use client";

import type { PostgraduateLetter } from "@/schemas/postgraduateLetter";
import { POSTGRADUATE_LETTER_LABELS } from "@/schemas/postgraduateLetter";

export type LetterPreviewFields = {
  competitionName: string;
  trackLabel: "Undergraduate" | "Postgraduate";
  recipientName?: string;
  recipientEmail?: string;
  whatsAppUrl?: string;
  headJudgeName?: string;
  sessionDate?: string;
  sessionTime?: string;
  meetingUrl?: string;
  evaluationFormUrl?: string;
  amount?: string;
  status?: string;
  reference?: string;
  formUrl?: string;
  formDue?: string;
  correctionBy?: string;
  reviewFormUrl?: string;
  deadline?: string;
  certificateUrl?: string;
  medal?: string;
  specialAward?: string;
  awardName?: string;
  prize?: string;
  researchTitle?: string;
  paperCount?: number;
  assignments?: { registrationNumber: string; title: string; levelSlot?: string }[];
  committeeRole?: string;
};

function line(label: string, value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? `${label}: ${trimmed}` : null;
}

function buildPreview(
  letter: PostgraduateLetter,
  fields: LetterPreviewFields
): { subject: string; body: string } {
  const name = fields.competitionName.trim() || "the competition";
  const person = fields.recipientName?.trim() || "Recipient";
  const track = fields.trackLabel;
  const signOff = `Best regards,\n${name} Secretariat\nUniversiti Kuala Lumpur Malaysian Institute of Information Technology (UniKL MIIT)`;

  if (letter === "welcome") {
    return {
      subject: `Welcoming the Judges for ${name} (${track})`,
      body: [
        "Assalamualaikum and greetings, respected Dato' / Prof. / Dr. / Sir / Madam,",
        `Dear all ${name} Judges,`,
        "",
        track === "Postgraduate"
          ? `Welcome to ${name}. Judging is based on the live presentation only. Judges must award marks during the session.`
          : `The judging of video presentations and abstracts will take place virtually.`,
        "",
        "In the meantime, please join the judges WhatsApp group via this link:",
        fields.whatsAppUrl?.trim() || "[WhatsApp group link]",
        "",
        "We shall email your appointment letter and/or certificate separately.",
        "Happy judging! We wish you a smooth and successful judging process.",
        "",
        `Best regards,\n${fields.headJudgeName?.trim() || "[Head judge name]"}\nHead Judge, ${name}\nUniKL MIIT`,
      ].join("\n"),
    };
  }

  if (letter === "arrangements") {
    const list =
      fields.assignments && fields.assignments.length > 0
        ? fields.assignments
            .map(
              (row, index) =>
                `${index + 1}. ${row.registrationNumber} — ${row.title}${
                  row.levelSlot ? ` (${row.levelSlot})` : ""
                }`
            )
            .join("\n")
        : "[Assigned presentations / projects]";
    return {
      subject: `${name}: Judging Arrangements (${track})`,
      body: [
        `Dear ${person},`,
        "",
        `With reference to our previous email regarding your role as a judge for ${name}, here are the judging arrangements.`,
        "",
        line("Judging date", fields.sessionDate),
        line("Time", fields.sessionTime),
        line(
          track === "Postgraduate" ? "Microsoft Teams link" : "Online judging link",
          fields.meetingUrl
        ),
        line("Evaluation form", fields.evaluationFormUrl),
        "",
        "Assigned entries:",
        list,
        "",
        signOff,
      ]
        .filter((part) => part !== null)
        .join("\n"),
    };
  }

  if (letter === "honorarium") {
    return {
      subject: `${name}: Judge Honorarium Payment (${track})`,
      body: [
        `Dear ${person},`,
        "",
        "Thank you for completing your evaluations. Below are your honorarium details.",
        "",
        line("Honorarium", fields.amount),
        line("Status", fields.status),
        line("Reference", fields.reference),
        fields.formUrl?.trim()
          ? fields.formDue?.trim()
            ? `If payment details are required, please submit them via ${fields.formUrl.trim()} by ${fields.formDue.trim()}.`
            : `If payment details are required, please submit them via ${fields.formUrl.trim()}.`
          : null,
        "",
        "Thank you again.",
        "",
        signOff,
      ]
        .filter((part) => part !== null)
        .join("\n"),
    };
  }

  if (letter === "judge-certificate" || letter === "reviewer-certificate") {
    const kind = letter === "judge-certificate" ? "Judge" : "Reviewer";
    return {
      subject: `${name}: Certificate of Appreciation – ${track} ${kind}`,
      body: [
        `Dear ${person},`,
        "",
        `Thank you for serving as a ${kind.toLowerCase()} for ${name}. Your Certificate of Appreciation is available at the link below.`,
        "",
        fields.certificateUrl?.trim() || "[Certificate link]",
        "",
        fields.correctionBy?.trim()
          ? `Please report any corrections by ${fields.correctionBy.trim()}.`
          : "Please report any corrections to the secretariat.",
        "",
        "We hope to have your support again.",
        "",
        signOff,
      ].join("\n"),
    };
  }

  if (letter === "review-guidelines") {
    return {
      subject: `${name}: Reviewing Guidelines (${track})`,
      body: [
        `Dear ${person},`,
        "",
        `Thank you for agreeing to review for ${name}.`,
        fields.paperCount != null
          ? `You have been assigned ${fields.paperCount} paper${fields.paperCount === 1 ? "" : "s"}.`
          : null,
        line("Review form", fields.reviewFormUrl),
        line("Deadline", fields.deadline),
        "",
        signOff,
      ]
        .filter((part) => part !== null)
        .join("\n"),
    };
  }

  if (letter === "participant-certificate") {
    return {
      subject: `${name}: Certificate Distribution (${track})`,
      body: [
        `Dear ${person},`,
        "",
        `Congratulations on your participation in ${name}.`,
        line("Project / research title", fields.researchTitle),
        line("Certificate", fields.medal),
        fields.specialAward?.trim()
          ? `Special award: ${fields.specialAward.trim()}`
          : null,
        "",
        fields.certificateUrl?.trim() || "[Certificate link]",
        "",
        fields.correctionBy?.trim()
          ? `Please report any corrections by ${fields.correctionBy.trim()}.`
          : "Please report any corrections to the secretariat.",
        "",
        signOff,
      ]
        .filter((part) => part !== null)
        .join("\n"),
    };
  }

  if (letter === "prize") {
    return {
      subject: `${name}: Prize Payment (${track})`,
      body: [
        `Dear ${person},`,
        "",
        `Congratulations on your award in ${name}.`,
        line("Project / research title", fields.researchTitle),
        line("Award", fields.awardName),
        line("Prize", fields.prize),
        line("Payment-details form", fields.formUrl),
        line("Form due date", fields.formDue),
        "",
        signOff,
      ]
        .filter((part) => part !== null)
        .join("\n"),
    };
  }

  return {
    subject: `${name}: Organising Committee Certificate (${track})`,
    body: [
      `Dear ${person},`,
      "",
      `Thank you for your commitment as a member of the ${name} organising committee.`,
      line("Role", fields.committeeRole),
      "",
      fields.certificateUrl?.trim() || "[Certificate link]",
      "",
      fields.correctionBy?.trim()
        ? `Please report any corrections by ${fields.correctionBy.trim()}.`
        : "Please report any corrections to the secretariat.",
      "",
      signOff,
    ]
      .filter((part) => part !== null)
      .join("\n"),
  };
}

export function LetterEmailPreview({
  letter,
  fields,
}: {
  letter: PostgraduateLetter;
  fields: LetterPreviewFields;
}) {
  const preview = buildPreview(letter, fields);
  const to = fields.recipientEmail?.trim();

  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-foreground/10 bg-muted/20 p-4">
      <div className="flex flex-col gap-1">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          Email preview · {POSTGRADUATE_LETTER_LABELS[letter]}
        </p>
        <p className="text-sm text-muted-foreground">
          Sample for the first selected recipient. Each selected person receives
          their own copy.
        </p>
      </div>
      <div className="rounded-xl bg-white p-4 text-sm shadow-sm ring-1 ring-foreground/10">
        <dl className="flex flex-col gap-2 border-b border-foreground/10 pb-3">
          <div className="grid gap-1 sm:grid-cols-[5rem_1fr]">
            <dt className="text-muted-foreground">To</dt>
            <dd className="break-all font-medium">
              {to
                ? `${fields.recipientName?.trim() || "Recipient"} <${to}>`
                : "Select a recipient to preview"}
            </dd>
          </div>
          <div className="grid gap-1 sm:grid-cols-[5rem_1fr]">
            <dt className="text-muted-foreground">Subject</dt>
            <dd className="font-medium">{preview.subject}</dd>
          </div>
        </dl>
        <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-relaxed text-foreground/90">
          {preview.body}
        </pre>
      </div>
    </div>
  );
}
