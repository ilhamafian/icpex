import "server-only";

import nodemailer, { type Transporter } from "nodemailer";

import {
  CLOSING_CEREMONY_MODE_LABELS,
  type ClosingCeremonyMode,
  type Competition,
} from "@/schemas/competitionSchema";
import {
  documentDeadlineLines,
  documentReviewPhrase,
  requirementsForLevel,
  requirementsForTiming,
  uploadTiming,
  type DocumentRequirement,
} from "@/schemas/documentRequirement";
import {
  competitionCategoryLabel,
  type EducationLevel,
} from "@/schemas/educationLevel";
import {
  educationLevelForRole,
  isPaperReviewerRole,
  USER_ROLE_LABELS,
  type UserRole,
} from "@/schemas/userRole";
import { readBankDetails } from "@/lib/bankDetails";
import { getCurrentCompetition } from "@/utils/currentCompetition";
import { formatMoney, type Currency } from "@/utils/registrationFee";

/** Formatted competition strings used in participant and judge emails. */
export type CompetitionEmailCopy = {
  name: string;
  formalName: string;
  theme: string;
  undergraduateStreamName: string;
  postgraduateStreamName: string;
  paymentDeadline: string;
  judgingPeriod: string;
  closingCeremony: string;
};

function formatEmailDate(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** HH:mm → "3:00 pm". Empty when the value is missing or invalid. */
function formatEmailTime(value: string | undefined) {
  const match = value?.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (!match) return "";
  const hours = Number(match[1]);
  const minutes = match[2];
  const suffix = hours >= 12 ? "pm" : "am";
  const hour12 = hours % 12 || 12;
  return `${hour12}:${minutes} ${suffix}`;
}

function formatClosingCeremony(
  competition: Pick<
    Competition,
    "closing_ceremony_date" | "closing_ceremony_mode" | "closing_ceremony_time"
  >
) {
  if (!competition.closing_ceremony_date || !competition.closing_ceremony_mode) {
    return "";
  }
  const date = formatEmailDate(competition.closing_ceremony_date);
  const mode = CLOSING_CEREMONY_MODE_LABELS[competition.closing_ceremony_mode];
  const time = formatEmailTime(competition.closing_ceremony_time ?? undefined);
  return `${date} (${mode}, ${time || "time to be confirmed"})`;
}

/** Build the email copy block from a competition record. */
export function competitionEmailCopy(
  competition: Pick<
    Competition,
    | "name"
    | "formal_name"
    | "theme"
    | "undergraduate_stream_name"
    | "postgraduate_stream_name"
    | "payment_deadline"
    | "judging_start_date"
    | "judging_due_date"
    | "closing_ceremony_date"
    | "closing_ceremony_mode"
    | "closing_ceremony_time"
  >
): CompetitionEmailCopy {
  const name = competition.name.trim();
  const formalName = competition.formal_name?.trim() || name;
  const theme = competition.theme?.trim() || "";
  const paymentDeadline = competition.payment_deadline
    ? formatEmailDate(competition.payment_deadline)
    : "";
  const judgingStart = competition.judging_start_date
    ? formatEmailDate(competition.judging_start_date)
    : "";
  const judgingEnd = competition.judging_due_date
    ? formatEmailDate(competition.judging_due_date)
    : "";
  const judgingPeriod =
    judgingStart && judgingEnd
      ? `${judgingStart} – ${judgingEnd}`
      : judgingEnd || judgingStart;
  return {
    name,
    formalName,
    theme,
    undergraduateStreamName:
      competition.undergraduate_stream_name?.trim() ||
      competitionCategoryLabel("UNDERGRADUATE"),
    postgraduateStreamName:
      competition.postgraduate_stream_name?.trim() ||
      competitionCategoryLabel("POSTGRADUATE"),
    paymentDeadline,
    judgingPeriod,
    closingCeremony: formatClosingCeremony(competition),
  };
}

type CompetitionEmailSource = Parameters<typeof competitionEmailCopy>[0];

/**
 * Email copy for a competition record. When the record is missing, use the
 * published competition so messages are not branded with a hardcoded name.
 */
export async function emailCopyFor(
  competition: CompetitionEmailSource | null | undefined
): Promise<CompetitionEmailCopy> {
  if (competition?.name.trim()) return competitionEmailCopy(competition);
  const current = await getCurrentCompetition();
  if (current) return competitionEmailCopy(current);
  return competitionEmailCopy({ name: "the competition" });
}

/** Stream / category display name for an education level. */
export function streamNameForLevel(
  copy: CompetitionEmailCopy,
  level: EducationLevel
) {
  return level === "UNDERGRADUATE"
    ? copy.undergraduateStreamName
    : copy.postgraduateStreamName;
}

function themedCompetition(copy: CompetitionEmailCopy) {
  return copy.theme
    ? `${copy.formalName}, themed "${copy.theme}"`
    : copy.formalName;
}

function coOrganiserSentence(copy: CompetitionEmailCopy) {
  return `Institutions that register five (5) paid participants will receive one (1) complimentary registration for a sixth participant and will be recognised as a Co-Organiser of ${copy.name}.`;
}

type MailAttachment = {
  filename: string;
  content: Buffer;
  contentType?: string;
};

type MailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
  attachments?: MailAttachment[];
  /** Which mailbox sends this. Defaults to the undergraduate account. */
  educationLevel?: EducationLevel;
};

function requireEnv(name: string) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing ${name}`);
  }
  return value;
}

type MailboxSettings = {
  user: string;
  pass: string;
  address: string;
  name?: string;
};

/**
 * Postgraduate mail uses the postgraduate mailbox. Mixed submissions and mail
 * that is not tied to one track (campus calls, super-admin invites) use the
 * undergraduate mailbox.
 */
export function mailboxForLevels(
  levels: Iterable<EducationLevel | null | undefined>
): EducationLevel {
  const list = [...levels].filter((level): level is EducationLevel => Boolean(level));
  if (list.length > 0 && list.every((level) => level === "POSTGRADUATE")) {
    return "POSTGRADUATE";
  }
  return "UNDERGRADUATE";
}

function mailboxSettings(level: EducationLevel): MailboxSettings {
  if (level === "POSTGRADUATE") {
    const user = requireEnv("MAIL_PG_USERNAME");
    const name = process.env.MAIL_PG_FROM_NAME?.trim();
    return {
      user,
      pass: requireEnv("MAIL_PG_PASSWORD"),
      address: process.env.MAIL_PG_FROM_ADDRESS?.trim() || user,
      name: name || undefined,
    };
  }

  const user = requireEnv("MAIL_USERNAME");
  const name = process.env.MAIL_FROM_NAME?.trim();
  return {
    user,
    pass: requireEnv("MAIL_PASSWORD"),
    address: process.env.MAIL_FROM_ADDRESS?.trim() || user,
    name: name || undefined,
  };
}

const transporters = new Map<EducationLevel, Transporter>();

function getTransporter(level: EducationLevel) {
  const existing = transporters.get(level);
  if (existing) return existing;

  const driver = process.env.MAIL_DRIVER ?? "smtp";
  if (driver !== "smtp") {
    throw new Error(`Unsupported MAIL_DRIVER "${driver}" (only "smtp" is supported)`);
  }

  const port = Number(requireEnv("MAIL_PORT"));
  if (!Number.isInteger(port)) {
    throw new Error("MAIL_PORT must be a number");
  }

  // "ssl" = implicit TLS (usually 465); "tls" = STARTTLS upgrade (usually 587).
  const encryption = process.env.MAIL_ENCRYPTION?.trim().toLowerCase();
  const mailbox = mailboxSettings(level);

  const transporter = nodemailer.createTransport({
    host: requireEnv("MAIL_HOST"),
    port,
    secure: encryption === "ssl",
    requireTLS: encryption === "tls",
    auth: {
      user: mailbox.user,
      pass: mailbox.pass,
    },
  });
  transporters.set(level, transporter);
  return transporter;
}

function fromFor(level: EducationLevel) {
  const mailbox = mailboxSettings(level);
  return mailbox.name
    ? { name: mailbox.name, address: mailbox.address }
    : mailbox.address;
}

/** DEV_MODE=true is the test environment: skip real delivery. Send when it is not true. */
function emailSendingEnabled() {
  return process.env.DEV_MODE?.trim().toLowerCase() !== "true";
}

async function sendMail(message: MailMessage) {
  if (!emailSendingEnabled()) {
    console.info(
      `[email] DEV_MODE is true, skipped "${message.subject}" to ${message.to}`
    );
    return;
  }

  const level = message.educationLevel ?? "UNDERGRADUATE";
  const { educationLevel: _educationLevel, ...rest } = message;
  await getTransporter(level).sendMail({ from: fromFor(level), ...rest });
}

const JUDGE_INVITE_ROLES = new Set<UserRole>([
  "POSTGRAD_JUDGE",
  "UNDERGRAD_JUDGE",
  "POSTGRAD_PAPER_REVIEWER",
  "UNDERGRAD_PAPER_REVIEWER",
  "POSTGRAD_JUDGE_LEADER",
  "UNDERGRAD_JUDGE_LEADER",
  "REVIEWER_LEADER",
]);

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function optionalEnv(name: string) {
  const value = process.env[name]?.trim();
  return value || undefined;
}

/** Drops whichever of email or phone is unset, and the whole sentence when both are. */
function contactSentence() {
  const email = optionalEnv("SECRETARIAT_EMAIL");
  const phone = optionalEnv("SECRETARIAT_PHONE");
  if (email && phone) {
    return `For any questions, please contact the secretariat at ${email} or ${phone}.`;
  }
  if (email) return `For any questions, please contact the secretariat at ${email}.`;
  if (phone) return `For any questions, please contact the secretariat at ${phone}.`;
  return "";
}

function signOffText(copy: CompetitionEmailCopy) {
  return `Warm regards,\nSecretariat, ${copy.name}\nUniKL MIIT`;
}

function signOffHtml(copy: CompetitionEmailCopy) {
  return `<p>Warm regards,<br>Secretariat, ${escapeHtml(copy.name)}<br>UniKL MIIT</p>`;
}

function greeting(name: string) {
  const safe = name.trim() || "Participant";
  return { text: `Dear ${safe},`, html: `<p>Dear ${escapeHtml(safe)},</p>` };
}

const INTRO_TEXT = "Greetings from the Research and Innovation Section, UniKL MIIT.";
const INTRO_HTML = `<p>${INTRO_TEXT}</p>`;

const PG_INTRO_TEXT = "Greetings from Universiti Kuala Lumpur!";
const PG_INTRO_HTML = `<p>${PG_INTRO_TEXT}</p>`;

const PG_PARTICIPANTS = {
  text: "Dear Participant(s) and Advisor(s),",
  html: "<p>Dear Participant(s) and Advisor(s),</p>",
};

const PG_FEE_LINES = [
  "UniKL: RM100",
  "IPTA/IPTS: RM150",
  "International: USD50",
];

function pgMailboxAddress() {
  return (
    process.env.MAIL_PG_FROM_ADDRESS?.trim() ||
    process.env.MAIL_PG_USERNAME?.trim() ||
    ""
  );
}

/** Contact line for postgraduate letters. Uses the postgraduate mailbox. */
function pgContactSentence() {
  const email = pgMailboxAddress();
  if (!email) return "";
  return `Should you have any enquiries, please contact the secretariat at ${email}.`;
}

function pgSignOffText(
  copy: CompetitionEmailCopy,
  team: "secretariat" | "judges" = "secretariat"
) {
  const line =
    team === "judges" ? `${copy.name} Judges Team` : `${copy.name} Secretariat`;
  return `Best regards,\n${line}\nUniKL MIIT`;
}

function pgSignOffHtml(
  copy: CompetitionEmailCopy,
  team: "secretariat" | "judges" = "secretariat"
) {
  const line =
    team === "judges" ? `${copy.name} Judges Team` : `${copy.name} Secretariat`;
  return `<p>Best regards,<br>${escapeHtml(line)}<br>UniKL MIIT</p>`;
}

function pgPayBy(copy: CompetitionEmailCopy) {
  return copy.paymentDeadline
    ? `Please pay by ${copy.paymentDeadline}.`
    : "Please pay by the published deadline.";
}

function pgLivePresentationWhen(copy: CompetitionEmailCopy) {
  return copy.judgingPeriod
    ? `Your 5MT Live Presentation will be held on ${copy.judgingPeriod}; judges will award marks during the session.`
    : "Your 5MT Live Presentation will be held on the published dates; judges will award marks during the session.";
}

function isPostgradJudgeRole(role: UserRole) {
  return role === "POSTGRAD_JUDGE" || role === "POSTGRAD_JUDGE_LEADER";
}

function isUndergradJudgeRole(role: UserRole) {
  return role === "UNDERGRAD_JUDGE" || role === "UNDERGRAD_JUDGE_LEADER";
}

function ugMailboxAddress() {
  return (
    process.env.MAIL_FROM_ADDRESS?.trim() ||
    process.env.MAIL_USERNAME?.trim() ||
    ""
  );
}

/** Contact line for undergraduate letters. Uses the undergraduate mailbox. */
function ugContactSentence() {
  const email = ugMailboxAddress();
  if (!email) return "";
  return `Should you have any enquiries, please contact the secretariat at ${email}.`;
}

function ugJudgingWhen(copy: CompetitionEmailCopy) {
  return copy.judgingPeriod
    ? `Judging will take place from ${copy.judgingPeriod}, based on your video presentation and abstract.`
    : "Judging is based on your video presentation and abstract.";
}

function joinText(parts: Array<string | undefined>) {
  return parts.filter((part) => part && part.trim()).join("\n\n");
}

function joinHtml(parts: Array<string | undefined>) {
  return parts.filter(Boolean).join("\n");
}

function paymentInstructions(competitionName: string, reference?: string) {
  const bank = readBankDetails();
  const paymentCode = competitionName.trim();
  const paymentRemarks = `UNIKLMIIT-${paymentCode}`;
  const textLines = [
    "Option 1: JomPAY",
    "Biller Code: 67496",
    "Reference Code 1: MyKad / Passport Number",
    `Reference Code 2: ${paymentCode}`,
  ];
  if (bank) {
    textLines.push(
      "",
      "Option 2: Telegraphic Transfer",
      `Account Name: ${bank.accountName}`,
      `Bank Account Number: ${bank.accountNumber}`,
      `Bank Name: ${bank.bankName}`,
      `Payment Remarks: ${paymentRemarks}`
    );
  }
  if (reference) {
    textLines.push("", `Use ${reference} as the payment reference.`);
  }

  const transferHtml = bank
    ? `<p><strong>Option 2: Telegraphic Transfer</strong><br>
Account Name: ${escapeHtml(bank.accountName)}<br>
Bank Account Number: ${escapeHtml(bank.accountNumber)}<br>
Bank Name: ${escapeHtml(bank.bankName)}<br>
Payment Remarks: ${escapeHtml(paymentRemarks)}</p>`
    : "";
  const referenceHtml = reference
    ? `<p>Use <strong>${escapeHtml(reference)}</strong> as the payment reference.</p>`
    : "";

  return {
    text: textLines.join("\n"),
    html: `<p><strong>Option 1: JomPAY</strong><br>
Biller Code: 67496<br>
Reference Code 1: MyKad / Passport Number<br>
Reference Code 2: ${escapeHtml(paymentCode)}</p>
${transferHtml}
${referenceHtml}`,
  };
}

function uploadLink(url: string, label: string) {
  return {
    text: `${label}:\n${url}`,
    html: `<p><a href="${escapeHtml(url)}">${escapeHtml(label)}</a></p>`,
  };
}

function detailList(rows: Array<[string, string]>) {
  const filled = rows.filter(([, value]) => value.trim());
  return {
    text: filled.map(([label, value]) => `${label}: ${value}`).join("\n"),
    html: `<ul>${filled
      .map(([label, value]) => `<li>${escapeHtml(label)}: ${escapeHtml(value)}</li>`)
      .join("")}</ul>`,
  };
}

function isJudgeInviteRole(role: UserRole) {
  return JUDGE_INVITE_ROLES.has(role);
}

function scoringLetterTitle(role: UserRole) {
  if (role === "REVIEWER_LEADER") return "Reviewer Leader";
  return isPaperReviewerRole(role) ? "Reviewer" : "Judge";
}

function judgeCategory(role: UserRole, copy: CompetitionEmailCopy) {
  if (role === "REVIEWER_LEADER") {
    return `${copy.undergraduateStreamName} and ${copy.postgraduateStreamName}`;
  }
  const level = educationLevelForRole(role);
  if (level === "POSTGRADUATE") return copy.postgraduateStreamName;
  if (level === "UNDERGRADUATE") return copy.undergraduateStreamName;
  return competitionCategoryLabel("UNDERGRADUATE");
}

export async function sendUserInviteEmail(options: {
  to: string;
  role: UserRole;
  /** Shown for competition-scoped roles (everything except super admin). */
  competitionName?: string;
  /** Required for judge invites so dates and theme come from the competition. */
  copy?: CompetitionEmailCopy;
  /** Document names listed in the judge invite review sentence. */
  documentRequirements?: DocumentRequirement[];
  /** Absent until the person accepts the invite and sets a name. */
  name?: string;
  inviteUrl: string;
}) {
  const competitionLabel =
    options.competitionName?.trim() ||
    options.copy?.name.trim() ||
    (await emailCopyFor(null)).name;

  if (isJudgeInviteRole(options.role)) {
    await sendJudgeInviteEmail({
      ...options,
      copy:
        options.copy ??
        (await emailCopyFor(
          options.competitionName?.trim()
            ? { name: options.competitionName }
            : null
        )),
      documentRequirements: options.documentRequirements,
    });
    return;
  }

  const roleLabel = options.competitionName
    ? `${USER_ROLE_LABELS[options.role]} for ${options.competitionName}`
    : USER_ROLE_LABELS[options.role];

  await sendMail({
    to: options.to,
    educationLevel: educationLevelForRole(options.role) ?? "UNDERGRADUATE",
    subject: `You're invited to ${competitionLabel}`,
    html: `
      <p>You have been invited to join ${escapeHtml(competitionLabel)} as a <strong>${escapeHtml(roleLabel)}</strong>.</p>
      <p>Click the link below to verify your email and create your password. This link expires in 7 days.</p>
      <p><a href="${escapeHtml(options.inviteUrl)}">Accept invitation</a></p>
      <p>If you did not expect this invitation, you can ignore this email.</p>
    `,
    text: `You have been invited to join ${competitionLabel} as a ${roleLabel}.\n\nAccept your invitation (expires in 7 days):\n${options.inviteUrl}\n\nIf you did not expect this invitation, you can ignore this email.`,
  });
}

async function sendJudgeInviteEmail(options: {
  to: string;
  role: UserRole;
  copy: CompetitionEmailCopy;
  name?: string;
  inviteUrl: string;
  documentRequirements?: DocumentRequirement[];
}) {
  const { copy } = options;
  const roleTitle = scoringLetterTitle(options.role);
  if (isPostgradJudgeRole(options.role)) {
    const greet = greeting(options.name?.trim() || roleTitle);
    const contact = pgContactSentence();
    const link = uploadLink(options.inviteUrl, "Accept invitation");
    const category = judgeCategory(options.role, copy);
    const judgingDate = copy.judgingPeriod
      ? `${copy.judgingPeriod} (live presentation)`
      : "The published live presentation dates";
    const details = detailList([
      ["Category", category],
      ["Judging date", judgingDate],
      ["Mode", "Online"],
    ]);
    const opening = `We are pleased to invite you to serve as a judge for the Postgraduate category of the ${copy.formalName} (${copy.name}).`;
    const judging =
      "Judging is based on the live presentation only, and judges must award marks during the session.";
    const accept =
      "Kindly open the link below to confirm your acceptance and create your password. This link expires in 7 days.";
    const close = "We look forward to your support.";
    await sendMail({
      to: options.to,
      educationLevel: "POSTGRADUATE",
      subject: `Invitation to Serve as a Judge: ${copy.name} (Postgraduate)`,
      html: joinHtml([
        PG_INTRO_HTML,
        greet.html,
        `<p>${escapeHtml(opening)}</p>`,
        details.html,
        `<p>${escapeHtml(judging)}</p>`,
        `<p>${escapeHtml(accept)}</p>`,
        link.html,
        contact ? `<p>${escapeHtml(contact)}</p>` : "",
        `<p>${escapeHtml(close)}</p>`,
        pgSignOffHtml(copy),
      ]),
      text: joinText([
        PG_INTRO_TEXT,
        greet.text,
        opening,
        details.text,
        judging,
        accept,
        link.text,
        contact,
        close,
        pgSignOffText(copy),
      ]),
    });
    return;
  }
  if (educationLevelForRole(options.role) === "POSTGRADUATE") {
    const greet = greeting(options.name?.trim() || roleTitle);
    const contact = pgContactSentence();
    const link = uploadLink(options.inviteUrl, "Accept invitation");
    const category = judgeCategory(options.role, copy);
    const details = detailList([
      ["Category", category],
      ["Review period", copy.judgingPeriod],
      ["Mode", "Online"],
    ]);
    const opening = `We are pleased to invite you to serve as a ${roleTitle.toLowerCase()} for the Postgraduate category of the ${copy.formalName} (${copy.name}).`;
    const accept =
      "Kindly open the link below to confirm your acceptance and create your password. This link expires in 7 days.";
    const close = "We look forward to your support.";
    await sendMail({
      to: options.to,
      educationLevel: "POSTGRADUATE",
      subject: `Invitation to Serve as a ${roleTitle}: ${copy.name} (Postgraduate)`,
      html: joinHtml([
        PG_INTRO_HTML,
        greet.html,
        `<p>${escapeHtml(opening)}</p>`,
        details.html,
        `<p>${escapeHtml(accept)}</p>`,
        link.html,
        contact ? `<p>${escapeHtml(contact)}</p>` : "",
        `<p>${escapeHtml(close)}</p>`,
        pgSignOffHtml(copy),
      ]),
      text: joinText([
        PG_INTRO_TEXT,
        greet.text,
        opening,
        details.text,
        accept,
        link.text,
        contact,
        close,
        pgSignOffText(copy),
      ]),
    });
    return;
  }
  if (isUndergradJudgeRole(options.role) || educationLevelForRole(options.role) === "UNDERGRADUATE") {
    const greet = greeting(options.name?.trim() || roleTitle);
    const contact = ugContactSentence();
    const link = uploadLink(options.inviteUrl, "Accept invitation");
    const category = judgeCategory(options.role, copy);
    const judgingDate = copy.judgingPeriod
      ? `${copy.judgingPeriod} (video and abstract)`
      : "The published judging dates";
    const reviewer = isPaperReviewerRole(options.role);
    const details = detailList([
      ["Category", category],
      [reviewer ? "Review period" : "Judging date", judgingDate],
      ["Mode", "Online"],
    ]);
    const opening = reviewer
      ? `We are pleased to invite you to serve as a reviewer for the Undergraduate category of the ${copy.formalName} (${copy.name}).`
      : `We are pleased to invite you to serve as a judge for the Undergraduate category of the ${copy.formalName} (${copy.name}).`;
    const accept =
      "Kindly open the link below to confirm your acceptance and create your password. This link expires in 7 days.";
    const close = "We look forward to your support.";
    await sendMail({
      to: options.to,
      educationLevel: "UNDERGRADUATE",
      subject: `Invitation to Serve as a ${reviewer ? "Reviewer" : "Judge"}: ${copy.name} (Undergraduate)`,
      html: joinHtml([
        PG_INTRO_HTML,
        greet.html,
        `<p>${escapeHtml(opening)}</p>`,
        details.html,
        `<p>${escapeHtml(accept)}</p>`,
        link.html,
        contact ? `<p>${escapeHtml(contact)}</p>` : "",
        `<p>${escapeHtml(close)}</p>`,
        pgSignOffHtml(copy),
      ]),
      text: joinText([
        PG_INTRO_TEXT,
        greet.text,
        opening,
        details.text,
        accept,
        link.text,
        contact,
        close,
        pgSignOffText(copy),
      ]),
    });
    return;
  }
  const greet = greeting(options.name?.trim() || roleTitle);
  const contact = contactSentence();
  const link = uploadLink(options.inviteUrl, "Accept invitation");
  const category = judgeCategory(options.role, copy);
  const details = detailList([
    ["Category", category],
    ["Judging Period", copy.judgingPeriod],
    ["Mode", "Online"],
    ["Closing Ceremony & Result Announcement", copy.closingCeremony],
  ]);
  const opening = `On behalf of the organising committee, we are pleased to invite you to serve as a ${roleTitle} for the ${themedCompetition(copy)}.`;
  const about = `${copy.name} is a virtual competition that brings together undergraduate and postgraduate participants from UniKL and other local and international institutions. It builds on the Kuala Lumpur Idea & Innovation Competition (KLIIC) and I-CPEX and now includes undergraduate innovation projects and postgraduate research communication through the Five-Minute Thesis (5MT) Competition. Your expertise and industry/academic perspectives would be valuable in evaluating the participants.`;
  const reviewLine = documentReviewPhrase(
    options.documentRequirements ?? []
  );
  const roleText = [
    `Your role as a ${roleTitle.toLowerCase()}:`,
    reviewLine,
    "Evaluate each submission using the official judging and evaluation form, which will be provided online.",
    "Submit your scores and comments by the end of the judging period.",
  ].join("\n");
  const accept =
    "Please open the link below to accept this invitation and create your password. This link expires in 7 days. If you have a conflict of interest with any participant or institution, please let us know so that we can reassign the submission.";
  const close = `We sincerely hope you will accept this invitation and look forward to your support for ${copy.name}.\n\nThank you.`;

  await sendMail({
    to: options.to,
    educationLevel: educationLevelForRole(options.role) ?? "UNDERGRADUATE",
    subject: `Invitation to Serve as a ${roleTitle}: ${copy.name}`,
    html: joinHtml([
      greet.html,
      INTRO_HTML,
      `<p>${escapeHtml(opening)}</p>`,
      `<p>${escapeHtml(about)}</p>`,
      "<p>Judging details:</p>",
      details.html,
      `<p>${escapeHtml(roleText).replace(/\n/g, "<br>")}</p>`,
      `<p>${escapeHtml(accept)}</p>`,
      link.html,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      `<p>${escapeHtml(close).replace(/\n/g, "<br>")}</p>`,
      signOffHtml(copy),
    ]),
    text: joinText([
      greet.text,
      INTRO_TEXT,
      opening,
      about,
      `Judging details:\n${details.text}`,
      roleText,
      accept,
      link.text,
      contact,
      close,
      signOffText(copy),
    ]),
  });
}

export async function sendJudgeApplicationReceivedEmail(options: {
  to: string;
  name: string;
  role: UserRole;
  copy: CompetitionEmailCopy;
}) {
  const roleTitle = isPaperReviewerRole(options.role) ? "reviewer" : "judge";
  const postgrad = educationLevelForRole(options.role) === "POSTGRADUATE";
  const greet = greeting(options.name);
  const opening = `Thank you for applying to serve as a ${roleTitle} for the ${themedCompetition(options.copy)}.`;
  const next =
    "We have received your application. If you are appointed, we will email you an official letter with a link to choose your password.";
  const contact = postgrad ? pgContactSentence() : ugContactSentence();

  await sendMail({
    to: options.to,
    educationLevel: educationLevelForRole(options.role) ?? "UNDERGRADUATE",
    subject: `Application received: ${options.copy.name}`,
    html: joinHtml([
      greet.html,
      PG_INTRO_HTML,
      `<p>${escapeHtml(opening)}</p>`,
      `<p>${escapeHtml(next)}</p>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : undefined,
      pgSignOffHtml(options.copy),
    ]),
    text: joinText([
      greet.text,
      PG_INTRO_TEXT,
      opening,
      next,
      contact,
      pgSignOffText(options.copy),
    ]),
  });
}

export async function sendJudgeApplicationAdminEmail(options: {
  to: string;
  applicantName: string;
  applicantEmail: string;
  role: UserRole;
  copy: CompetitionEmailCopy;
  reviewUrl: string;
}) {
  const roleLabel = USER_ROLE_LABELS[options.role];
  const greet = greeting("Colleague");
  const opening = `${options.applicantName} (${options.applicantEmail}) applied to serve as a ${roleLabel} for ${options.copy.name}.`;
  const link = uploadLink(options.reviewUrl, "Review applications");

  await sendMail({
    to: options.to,
    educationLevel: educationLevelForRole(options.role) ?? "UNDERGRADUATE",
    subject: `New ${roleLabel} application: ${options.applicantName}`,
    html: joinHtml([
      greet.html,
      `<p>${escapeHtml(opening)}</p>`,
      link.html,
      signOffHtml(options.copy),
    ]),
    text: joinText([
      greet.text,
      opening,
      link.text,
      signOffText(options.copy),
    ]),
  });
}

export async function sendJudgeAppointmentEmail(options: {
  to: string;
  name: string;
  role: UserRole;
  copy: CompetitionEmailCopy;
  passwordUrl: string;
  /** Shown on the postgraduate judge confirmation. */
  nationalId?: string;
  mobile?: string;
}) {
  const roleTitle = scoringLetterTitle(options.role);
  if (educationLevelForRole(options.role) === "POSTGRADUATE") {
    const greet = greeting(options.name);
    const contact = pgContactSentence();
    const link = uploadLink(options.passwordUrl, "Choose a password");
    const access =
      "Open the link below to choose a password and sign in. This link expires in 7 days.";
    const track = `Postgraduate: ${options.copy.postgraduateStreamName}`;
    if (isPaperReviewerRole(options.role)) {
      const opening = `Thank you for accepting our invitation to serve as a reviewer for ${options.copy.name}.`;
      const details = detailList([
        ["Category", track],
        ["Review period", options.copy.judgingPeriod],
      ]);
      const followUp =
        "The guidelines and assigned papers will be sent to you separately.";
      const close = "We look forward to working with you.";
      await sendMail({
        to: options.to,
        educationLevel: "POSTGRADUATE",
        subject: `${options.copy.name}: Confirmation as Reviewer (Postgraduate)`,
        html: joinHtml([
          PG_INTRO_HTML,
          greet.html,
          `<p>${escapeHtml(opening)}</p>`,
          details.html,
          `<p>${escapeHtml(followUp)}</p>`,
          `<p>${escapeHtml(access)}</p>`,
          link.html,
          contact ? `<p>${escapeHtml(contact)}</p>` : "",
          `<p>${escapeHtml(close)}</p>`,
          pgSignOffHtml(options.copy),
        ]),
        text: joinText([
          PG_INTRO_TEXT,
          greet.text,
          opening,
          details.text,
          followUp,
          access,
          link.text,
          contact,
          close,
          pgSignOffText(options.copy),
        ]),
      });
      return;
    }

    const opening = `Congratulations! You have been confirmed as one of the judges for the ${options.copy.formalName} (${options.copy.name}).`;
    const details = detailList([
      ["Name", options.name],
      ["MyKad / Passport No.", options.nationalId?.trim() || ""],
      ["Mobile No.", options.mobile?.trim() || ""],
      ["Email Address", options.to],
      ["Category", track],
    ]);
    const judgingDate = options.copy.judgingPeriod
      ? `Judging date: ${options.copy.judgingPeriod} (live presentation). Judges must award marks during the live session.`
      : "Judges must award marks during the live session.";
    const thanks =
      "We appreciate your willingness to give your time and expertise to evaluate our participants and make this event a success.";
    const close = `Thank you, and we look forward to welcoming you to ${options.copy.name}!`;
    await sendMail({
      to: options.to,
      educationLevel: "POSTGRADUATE",
      subject: `${options.copy.name}: Confirmation as Judge (Postgraduate)`,
      html: joinHtml([
        greet.html,
        `<p>${escapeHtml(opening)}</p>`,
        "<p>Below are the details of your confirmation as a judge:</p>",
        details.html,
        `<p>${escapeHtml(judgingDate)}</p>`,
        `<p>${escapeHtml(thanks)}</p>`,
        `<p>${escapeHtml(access)}</p>`,
        link.html,
        contact ? `<p>${escapeHtml(contact)}</p>` : "",
        `<p>${escapeHtml(close)}</p>`,
        pgSignOffHtml(options.copy, "judges"),
      ]),
      text: joinText([
        greet.text,
        opening,
        `Below are the details of your confirmation as a judge:\n${details.text}`,
        judgingDate,
        thanks,
        access,
        link.text,
        contact,
        close,
        pgSignOffText(options.copy, "judges"),
      ]),
    });
    return;
  }
  if (educationLevelForRole(options.role) === "UNDERGRADUATE") {
    const greet = greeting(options.name);
    const contact = ugContactSentence();
    const link = uploadLink(options.passwordUrl, "Choose a password");
    const access =
      "Open the link below to choose a password and sign in. This link expires in 7 days.";
    const track = `Undergraduate: ${options.copy.undergraduateStreamName}`;
    if (isPaperReviewerRole(options.role)) {
      const opening = `Thank you for accepting our invitation to serve as a reviewer for ${options.copy.name}.`;
      const details = detailList([
        ["Category", track],
        ["Review period", options.copy.judgingPeriod],
        ["Mode", "Online"],
      ]);
      const followUp =
        "The guidelines and assigned papers will be sent to you separately.";
      const close = "We look forward to working with you.";
      await sendMail({
        to: options.to,
        educationLevel: "UNDERGRADUATE",
        subject: `${options.copy.name}: Confirmation as Reviewer (Undergraduate)`,
        html: joinHtml([
          PG_INTRO_HTML,
          greet.html,
          `<p>${escapeHtml(opening)}</p>`,
          details.html,
          `<p>${escapeHtml(followUp)}</p>`,
          `<p>${escapeHtml(access)}</p>`,
          link.html,
          contact ? `<p>${escapeHtml(contact)}</p>` : "",
          `<p>${escapeHtml(close)}</p>`,
          pgSignOffHtml(options.copy),
        ]),
        text: joinText([
          PG_INTRO_TEXT,
          greet.text,
          opening,
          details.text,
          followUp,
          access,
          link.text,
          contact,
          close,
          pgSignOffText(options.copy),
        ]),
      });
      return;
    }

    const opening = `Congratulations! You have been confirmed as one of the judges for the ${options.copy.formalName} (${options.copy.name}).`;
    const details = detailList([
      ["Name", options.name],
      ["MyKad / Passport No.", options.nationalId?.trim() || ""],
      ["Mobile No.", options.mobile?.trim() || ""],
      ["Email Address", options.to],
      ["Category", track],
    ]);
    const judgingDate = options.copy.judgingPeriod
      ? `Judging date: ${options.copy.judgingPeriod} (video and abstract).`
      : "Judging is based on the video presentation and abstract.";
    const thanks =
      "We appreciate your willingness to give your time and expertise to evaluate our participants and make this event a success.";
    const close = `Thank you, and we look forward to welcoming you to ${options.copy.name}!`;
    await sendMail({
      to: options.to,
      educationLevel: "UNDERGRADUATE",
      subject: `${options.copy.name}: Confirmation as Judge (Undergraduate)`,
      html: joinHtml([
        greet.html,
        `<p>${escapeHtml(opening)}</p>`,
        "<p>Below are the details of your confirmation as a judge:</p>",
        details.html,
        `<p>${escapeHtml(judgingDate)}</p>`,
        `<p>${escapeHtml(thanks)}</p>`,
        `<p>${escapeHtml(access)}</p>`,
        link.html,
        contact ? `<p>${escapeHtml(contact)}</p>` : "",
        `<p>${escapeHtml(close)}</p>`,
        pgSignOffHtml(options.copy, "judges"),
      ]),
      text: joinText([
        greet.text,
        opening,
        `Below are the details of your confirmation as a judge:\n${details.text}`,
        judgingDate,
        thanks,
        access,
        link.text,
        contact,
        close,
        pgSignOffText(options.copy, "judges"),
      ]),
    });
    return;
  }
  const greet = greeting(options.name);
  const contact = contactSentence();
  const opening = `We are pleased to appoint you as a ${roleTitle} for the ${themedCompetition(options.copy)}.`;
  const access =
    "Open the link below to choose a password and sign in. This link expires in 7 days.";
  const link = uploadLink(options.passwordUrl, "Choose a password");
  const conflict =
    isPaperReviewerRole(options.role) || options.role === "REVIEWER_LEADER"
    ? "If you can no longer carry out this role, please tell the secretariat as soon as you can."
    : "If you have a conflict of interest with any participant or institution, please tell the secretariat so the submission can be reassigned.";
  const close = `Thank you for supporting ${options.copy.name}.`;

  await sendMail({
    to: options.to,
    educationLevel: educationLevelForRole(options.role) ?? "UNDERGRADUATE",
    subject: `Appointment as a ${roleTitle}: ${options.copy.name}`,
    html: joinHtml([
      greet.html,
      INTRO_HTML,
      `<p>${escapeHtml(opening)}</p>`,
      `<p>${escapeHtml(access)}</p>`,
      link.html,
      `<p>${escapeHtml(conflict)}</p>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : undefined,
      `<p>${escapeHtml(close)}</p>`,
      signOffHtml(options.copy),
    ]),
    text: joinText([
      greet.text,
      INTRO_TEXT,
      opening,
      access,
      link.text,
      conflict,
      contact,
      close,
      signOffText(options.copy),
    ]),
  });
}

export type JudgeEvaluationReminderKind =
  | "started"
  | "due-soon"
  | "both"
  | "unscored";

/** Ask assigned judges to score. Scheduled kinds go to every assigned judge; `unscored` is the leader nudge. */
export async function sendJudgeEvaluationReminderEmail(options: {
  to: string;
  name?: string;
  copy: CompetitionEmailCopy;
  educationLevel: EducationLevel;
  kind: JudgeEvaluationReminderKind;
  /** Absolute URL of the judge's assignment list. */
  assignmentsUrl: string;
  /** Unscored assignments for this judge. Used by the leader reminder. */
  outstandingCount?: number;
}) {
  const { copy } = options;
  const greet = greeting(options.name?.trim() || "Judge");
  if (options.educationLevel !== "POSTGRADUATE") {
    const link = uploadLink(options.assignmentsUrl, "Evaluation link");
    const contact = ugContactSentence();
    const outstanding = options.outstandingCount ?? 0;
    const details = detailList([
      ["Category", copy.undergraduateStreamName],
      ["Number of entries", outstanding > 0 ? String(outstanding) : ""],
      ["Evaluation link", options.assignmentsUrl],
      ["Deadline", copy.judgingPeriod || "The published judging deadline"],
    ]);
    const opening =
      "We hope you are doing well. This is a gentle reminder to complete your evaluation of the video presentations and abstracts assigned to you.";
    const close = "Thank you for your valuable contribution.";
    await sendMail({
      to: options.to,
      educationLevel: "UNDERGRADUATE",
      subject: `Friendly Reminder: ${copy.name} Judging Deadline`,
      html: joinHtml([
        PG_INTRO_HTML,
        greet.html,
        `<p>${escapeHtml(opening)}</p>`,
        details.html,
        link.html,
        contact ? `<p>${escapeHtml(contact)}</p>` : "",
        `<p>${escapeHtml(close)}</p>`,
        pgSignOffHtml(copy),
      ]),
      text: joinText([
        PG_INTRO_TEXT,
        greet.text,
        opening,
        details.text,
        link.text,
        contact,
        close,
        pgSignOffText(copy),
      ]),
    });
    return;
  }
  const link = uploadLink(options.assignmentsUrl, "Open your assignments");
  const contact = pgContactSentence();
  const due = copy.judgingPeriod
    ? `The judging period is ${copy.judgingPeriod}.`
    : "Please submit your scores by the published scoring due date.";
  const outstanding = options.outstandingCount ?? 0;
  const outstandingLine =
    outstanding === 1
      ? "You still have 1 assignment without a submitted score."
      : `You still have ${outstanding} assignments without a submitted score.`;

  const opening =
    options.kind === "due-soon"
      ? `This is a reminder that scores for the ${themedCompetition(copy)} are due in 3 days.`
      : options.kind === "unscored"
        ? `This is a reminder to finish scoring your assignments for the ${themedCompetition(copy)}.`
        : options.kind === "both"
          ? `Judging for the ${themedCompetition(copy)} has begun, and scores are due within the next 3 days.`
          : `Judging for the ${themedCompetition(copy)} has begun.`;

  const body = [opening, options.kind === "unscored" ? outstandingLine : "", due]
    .filter(Boolean)
    .join(" ");

  await sendMail({
    to: options.to,
    educationLevel: "POSTGRADUATE",
    subject:
      options.kind === "due-soon" || options.kind === "both"
        ? `Reminder: scores due soon — ${copy.name}`
        : `Reminder: please evaluate your assignments — ${copy.name}`,
    html: joinHtml([
      greet.html,
      PG_INTRO_HTML,
      `<p>${escapeHtml(body)}</p>`,
      link.html,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      greet.text,
      PG_INTRO_TEXT,
      body,
      link.text,
      contact,
      pgSignOffText(copy),
    ]),
  });
}

export async function sendRegistrationSubmittedEmail(options: {
  to: string;
  participantName: string;
  registrationNumber: string;
  institutionName: string;
  educationLevel: EducationLevel;
  trackName: string;
  projectTitle: string;
  /** When false, the registration is free and no payment email will follow. */
  paymentDue: boolean;
  copy: CompetitionEmailCopy;
  documentRequirements?: DocumentRequirement[];
}) {
  const { copy } = options;
  if (options.educationLevel === "POSTGRADUATE") {
    const contact = pgContactSentence();
    const details = detailList([
      ["Registration ID", options.registrationNumber],
      ["Research Title", options.projectTitle],
      ["Category", options.trackName || streamNameForLevel(copy, "POSTGRADUATE")],
    ]);
    const opening = `On behalf of the ${copy.name} committee, thank you for your registration in the ${copy.formalName} (${copy.name}).`;
    const instructions = options.paymentDue
      ? paymentInstructions(copy.name)
      : undefined;
    const paymentNote = options.paymentDue
      ? `${pgPayBy(copy)} After payment, the secretariat will email you a link to upload your proof of payment.`
      : "No payment is due for this registration.";
    const fees = options.paymentDue
      ? ["Fee", ...PG_FEE_LINES].join("\n")
      : "";
    const close = `Thank you, and we look forward to welcoming you to ${copy.name}!`;
    await sendMail({
      to: options.to,
      educationLevel: "POSTGRADUATE",
      subject: `${copy.name}: Letter of Acceptance (Postgraduate)`,
      html: joinHtml([
        PG_INTRO_HTML,
        PG_PARTICIPANTS.html,
        `<p>${escapeHtml(opening)}</p>`,
        details.html,
        options.paymentDue
          ? `<p><strong>Fee</strong></p><ul>${PG_FEE_LINES.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`
          : "",
        instructions?.html,
        `<p>${escapeHtml(paymentNote)}</p>`,
        contact ? `<p>${escapeHtml(contact)}</p>` : "",
        `<p>${escapeHtml(close)}</p>`,
        pgSignOffHtml(copy),
      ]),
      text: joinText([
        PG_INTRO_TEXT,
        PG_PARTICIPANTS.text,
        opening,
        details.text,
        fees,
        instructions?.text,
        paymentNote,
        contact,
        close,
        pgSignOffText(copy),
      ]),
    });
    return;
  }
  const contact = ugContactSentence();
  const details = detailList([
    ["Registration ID", options.registrationNumber],
    ["Project Title", options.projectTitle],
    ["Category", options.trackName || streamNameForLevel(copy, "UNDERGRADUATE")],
  ]);
  const opening = `On behalf of the ${copy.name} committee, thank you for your registration in the ${copy.formalName} (${copy.name}).`;
  const instructions = options.paymentDue ? paymentInstructions(copy.name) : undefined;
  const paymentNote = options.paymentDue
    ? `${pgPayBy(copy)} After payment, the secretariat will email you a link to upload your proof of payment.`
    : "No payment is due for this registration.";
  const fees = options.paymentDue ? ["Fee", ...PG_FEE_LINES].join("\n") : "";
  const close = `Thank you, and we look forward to welcoming you to ${copy.name}!`;
  await sendMail({
    to: options.to,
    educationLevel: "UNDERGRADUATE",
    subject: `${copy.name}: Letter of Acceptance (Undergraduate)`,
    html: joinHtml([
      PG_INTRO_HTML,
      PG_PARTICIPANTS.html,
      `<p>${escapeHtml(opening)}</p>`,
      details.html,
      options.paymentDue
        ? `<p><strong>Fee</strong></p><ul>${PG_FEE_LINES.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`
        : "",
      instructions?.html,
      `<p>${escapeHtml(paymentNote)}</p>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      `<p>${escapeHtml(close)}</p>`,
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      PG_PARTICIPANTS.text,
      opening,
      details.text,
      fees,
      instructions?.text,
      paymentNote,
      contact,
      close,
      pgSignOffText(copy),
    ]),
  });
}

type PaymentLetter = {
  participantName: string;
  institutionName: string;
  categoryLabel: string;
  registrationNumber: string;
};

export async function sendPaymentRequestEmail(options: {
  to: string;
  submissionNumber: string;
  amount: number;
  currency: Currency;
  payUrl: string;
  projects: { title: string; amount: number }[];
  letter: PaymentLetter;
  educationLevel: EducationLevel;
  copy: CompetitionEmailCopy;
}) {
  const { copy } = options;
  if (options.educationLevel === "POSTGRADUATE") {
    const contact = pgContactSentence();
    const total = formatMoney(options.amount, options.currency);
    const instructions = paymentInstructions(copy.name, options.submissionNumber);
    const link = uploadLink(options.payUrl, "Upload your proof of payment");
    const title = options.projects.map((project) => project.title).filter(Boolean).join("; ");
    const details = detailList([
      ["Registration ID", options.letter.registrationNumber],
      ["Research Title", title],
      ["Category", options.letter.categoryLabel],
      ["Amount due", total],
    ]);
    const opening = `On behalf of the ${copy.name} committee, thank you for your registration in the ${copy.formalName} (${copy.name}).`;
    const paymentNote = `${pgPayBy(copy)} After payment, open the link below to upload your proof of payment.`;
    const judging =
      "Entries without confirmed payment will not proceed to the live presentation and judging.";
    const close = `Thank you, and we look forward to welcoming you to ${copy.name}!`;
    await sendMail({
      to: options.to,
      educationLevel: "POSTGRADUATE",
      subject: `${copy.name}: Registration Fee Payment (${options.submissionNumber})`,
      html: joinHtml([
        PG_INTRO_HTML,
        PG_PARTICIPANTS.html,
        `<p>${escapeHtml(opening)}</p>`,
        details.html,
        `<ul>${PG_FEE_LINES.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`,
        instructions.html,
        `<p>${escapeHtml(paymentNote)}</p>`,
        link.html,
        `<p>${escapeHtml(judging)}</p>`,
        contact ? `<p>${escapeHtml(contact)}</p>` : "",
        `<p>${escapeHtml(close)}</p>`,
        pgSignOffHtml(copy),
      ]),
      text: joinText([
        PG_INTRO_TEXT,
        PG_PARTICIPANTS.text,
        opening,
        details.text,
        PG_FEE_LINES.join("\n"),
        instructions.text,
        paymentNote,
        link.text,
        judging,
        contact,
        close,
        pgSignOffText(copy),
      ]),
    });
    return;
  }
  const contact = ugContactSentence();
  const total = formatMoney(options.amount, options.currency);
  const instructions = paymentInstructions(copy.name, options.submissionNumber);
  const link = uploadLink(options.payUrl, "Upload your proof of payment");
  const title = options.projects.map((project) => project.title).filter(Boolean).join("; ");
  const details = detailList([
    ["Registration ID", options.letter.registrationNumber],
    ["Project Title", title],
    ["Category", options.letter.categoryLabel],
    ["Amount due", total],
  ]);
  const opening = `On behalf of the ${copy.name} committee, thank you for your registration in the ${copy.formalName} (${copy.name}).`;
  const paymentNote = `${pgPayBy(copy)} After payment, open the link below to upload your proof of payment.`;
  const judging = "Entries without confirmed payment will not proceed to judging.";
  const close = `Thank you, and we look forward to welcoming you to ${copy.name}!`;
  await sendMail({
    to: options.to,
    educationLevel: "UNDERGRADUATE",
    subject: `${copy.name}: Registration Fee Payment (${options.submissionNumber})`,
    html: joinHtml([
      PG_INTRO_HTML,
      PG_PARTICIPANTS.html,
      `<p>${escapeHtml(opening)}</p>`,
      details.html,
      `<ul>${PG_FEE_LINES.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`,
      instructions.html,
      `<p>${escapeHtml(paymentNote)}</p>`,
      link.html,
      `<p>${escapeHtml(judging)}</p>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      `<p>${escapeHtml(close)}</p>`,
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      PG_PARTICIPANTS.text,
      opening,
      details.text,
      PG_FEE_LINES.join("\n"),
      instructions.text,
      paymentNote,
      link.text,
      judging,
      contact,
      close,
      pgSignOffText(copy),
    ]),
  });
}

export async function sendNoPaymentDueEmail(options: {
  to: string;
  submissionNumber: string;
  participantName: string;
  educationLevel: EducationLevel;
  copy: CompetitionEmailCopy;
}) {
  const { copy } = options;
  const postgrad = options.educationLevel === "POSTGRADUATE";
  const greet = greeting(options.participantName);
  const contact = postgrad ? pgContactSentence() : ugContactSentence();
  const body = `Your registration ${options.submissionNumber} has been reviewed. No payment is due.`;

  await sendMail({
    to: options.to,
    educationLevel: options.educationLevel,
    subject: `${copy.name}: No Payment Due (${options.submissionNumber})`,
    html: joinHtml([
      greet.html,
      PG_INTRO_HTML,
      `<p>${escapeHtml(body)}</p>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      greet.text,
      PG_INTRO_TEXT,
      body,
      contact,
      pgSignOffText(copy),
    ]),
  });
}

export async function sendPaymentReceivedEmail(options: {
  to: string;
  submissionNumber: string;
  participantName: string;
  invoiceNumber: string;
  amount: number;
  currency: Currency;
  invoicePdf: Buffer;
  educationLevel: EducationLevel;
  copy: CompetitionEmailCopy;
  /** Extra amount the participant transferred, refunded outside the app. */
  overpaid?: { amount: number; currency: Currency };
  registrationNumber?: string;
  projectTitle?: string;
  documentLinks?: { label: string; url: string }[];
}) {
  const { copy } = options;
  const total = formatMoney(options.amount, options.currency);
  const attachment = {
    filename: `${options.invoiceNumber}.pdf`,
    content: options.invoicePdf,
    contentType: "application/pdf",
  };
  if (options.educationLevel === "POSTGRADUATE") {
    const contact = pgContactSentence();
    const links = options.documentLinks ?? [];
    const details = detailList([
      ["Registration ID", options.registrationNumber || options.submissionNumber],
      ["Research Title", options.projectTitle ?? ""],
      ["Receipt No.", options.invoiceNumber],
      ["Amount paid", total],
      ...links.map((link): [string, string] => [link.label, link.url]),
    ]);
    const opening = "Thank you for your payment. Attached herewith is your official receipt.";
    const deadline = copy.paymentDeadline
      ? `Please complete your submission by ${copy.paymentDeadline}.`
      : "Please complete your submission by the published deadline.";
    const live = copy.judgingPeriod
      ? `Your 5MT Live Presentation will be held on ${copy.judgingPeriod}; judges will award marks during the session.`
      : "Your 5MT Live Presentation will be held on the published dates; judges will award marks during the session.";
    const refund = options.overpaid
      ? `You transferred ${formatMoney(options.overpaid.amount, options.overpaid.currency)} more than the amount due. The secretariat will refund the difference.`
      : "";
    const close = "We look forward to your submission!";
    const linkHtml = links
      .map(
        (link) =>
          `<li>${escapeHtml(link.label)}: <a href="${escapeHtml(link.url)}">${escapeHtml(link.url)}</a></li>`
      )
      .join("");
    await sendMail({
      to: options.to,
      educationLevel: "POSTGRADUATE",
      subject: `${copy.name}: Payment Confirmation and Submission Links (Postgraduate)`,
      html: joinHtml([
        PG_INTRO_HTML,
        PG_PARTICIPANTS.html,
        `<p>${escapeHtml(opening)}</p>`,
        details.html,
        linkHtml ? `<ul>${linkHtml}</ul>` : "",
        refund ? `<p>${escapeHtml(refund)}</p>` : "",
        `<p>${escapeHtml(deadline)}</p>`,
        `<p>${escapeHtml(live)}</p>`,
        contact ? `<p>${escapeHtml(contact)}</p>` : "",
        `<p>${escapeHtml(close)}</p>`,
        pgSignOffHtml(copy),
      ]),
      text: joinText([
        PG_INTRO_TEXT,
        PG_PARTICIPANTS.text,
        opening,
        details.text,
        refund,
        deadline,
        live,
        contact,
        close,
        pgSignOffText(copy),
      ]),
      attachments: [attachment],
    });
    return;
  }
  const contact = ugContactSentence();
  const links = options.documentLinks ?? [];
  const details = detailList([
    ["Registration ID", options.registrationNumber || options.submissionNumber],
    ["Project Title", options.projectTitle ?? ""],
    ["Receipt No.", options.invoiceNumber],
    ["Amount paid", total],
    ...links.map((link): [string, string] => [link.label, link.url]),
  ]);
  const opening = "Thank you for your payment. Attached herewith is your official receipt.";
  const deadline = copy.paymentDeadline
    ? `Please complete your submission by ${copy.paymentDeadline}.`
    : "Please complete your submission by the published deadline.";
  const refund = options.overpaid
    ? `You transferred ${formatMoney(options.overpaid.amount, options.overpaid.currency)} more than the amount due. The secretariat will refund the difference.`
    : "";
  const close = "We look forward to your submission!";
  const linkHtml = links
    .map(
      (link) =>
        `<li>${escapeHtml(link.label)}: <a href="${escapeHtml(link.url)}">${escapeHtml(link.url)}</a></li>`
    )
    .join("");
  await sendMail({
    to: options.to,
    educationLevel: "UNDERGRADUATE",
    subject: `${copy.name}: Payment Confirmation and Submission Links (Undergraduate)`,
    html: joinHtml([
      PG_INTRO_HTML,
      PG_PARTICIPANTS.html,
      `<p>${escapeHtml(opening)}</p>`,
      details.html,
      linkHtml ? `<ul>${linkHtml}</ul>` : "",
      refund ? `<p>${escapeHtml(refund)}</p>` : "",
      `<p>${escapeHtml(deadline)}</p>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      `<p>${escapeHtml(close)}</p>`,
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      PG_PARTICIPANTS.text,
      opening,
      details.text,
      refund,
      deadline,
      contact,
      close,
      pgSignOffText(copy),
    ]),
    attachments: [attachment],
  });
}

export async function sendUnderpaidEmail(options: {
  to: string;
  submissionNumber: string;
  participantName: string;
  balance: number;
  currency: Currency;
  payUrl: string;
  educationLevel: EducationLevel;
  copy: CompetitionEmailCopy;
}) {
  const { copy } = options;
  const balance = formatMoney(options.balance, options.currency);
  const instructions = paymentInstructions(copy.name, options.submissionNumber);
  if (options.educationLevel === "POSTGRADUATE") {
    const contact = pgContactSentence();
    const link = uploadLink(options.payUrl, "Upload your proof of payment");
    const byDeadline = copy.paymentDeadline ? ` by ${copy.paymentDeadline}` : "";
    const body = `We checked your transfer for registration ${options.submissionNumber}. It was ${balance} short of the amount due. Please transfer the remaining balance of ${balance}${byDeadline}, using ${options.submissionNumber} as the payment reference, then upload the new receipt.`;
    const judging =
      "Entries without confirmed payment will not proceed to the live presentation and judging.";
    await sendMail({
      to: options.to,
      educationLevel: "POSTGRADUATE",
      subject: `${copy.name}: Registration Fee Balance Due (${options.submissionNumber})`,
      html: joinHtml([
        PG_INTRO_HTML,
        PG_PARTICIPANTS.html,
        `<p>${escapeHtml(body)}</p>`,
        `<ul>${PG_FEE_LINES.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`,
        instructions.html,
        link.html,
        `<p>${escapeHtml(judging)}</p>`,
        contact ? `<p>${escapeHtml(contact)}</p>` : "",
        pgSignOffHtml(copy),
      ]),
      text: joinText([
        PG_INTRO_TEXT,
        PG_PARTICIPANTS.text,
        body,
        PG_FEE_LINES.join("\n"),
        instructions.text,
        link.text,
        judging,
        contact,
        pgSignOffText(copy),
      ]),
    });
    return;
  }
  const contact = ugContactSentence();
  const link = uploadLink(options.payUrl, "Upload your proof of payment");
  const byDeadline = copy.paymentDeadline ? ` by ${copy.paymentDeadline}` : "";
  const body = `We checked your transfer for registration ${options.submissionNumber}. It was ${balance} short of the amount due. Please transfer the remaining balance of ${balance}${byDeadline}, using ${options.submissionNumber} as the payment reference, then upload the new receipt.`;
  const judging = "Entries without confirmed payment will not proceed to judging.";
  await sendMail({
    to: options.to,
    educationLevel: "UNDERGRADUATE",
    subject: `${copy.name}: Registration Fee Balance Due (${options.submissionNumber})`,
    html: joinHtml([
      PG_INTRO_HTML,
      PG_PARTICIPANTS.html,
      `<p>${escapeHtml(body)}</p>`,
      `<ul>${PG_FEE_LINES.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`,
      instructions.html,
      link.html,
      `<p>${escapeHtml(judging)}</p>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      PG_PARTICIPANTS.text,
      body,
      PG_FEE_LINES.join("\n"),
      instructions.text,
      link.text,
      judging,
      contact,
      pgSignOffText(copy),
    ]),
  });
}

export async function sendCampusInvitationEmail(options: {
  to: string;
  copy: CompetitionEmailCopy;
  /** Absolute registration / landing URL. */
  registerUrl: string;
  /** Registration window shown as "start – end". */
  registrationPeriod: string;
  /** Tracks for each education level the competition accepts. */
  trackSections: { level: EducationLevel; tracks: string[] }[];
  /** Competition document uploads used for the submission comparison. */
  documentRequirements?: DocumentRequirement[];
  poster?: {
    filename: string;
    content: Buffer;
    contentType?: string;
  };
}) {
  const { copy } = options;
  const levels =
    options.trackSections.length > 0
      ? options.trackSections.map((section) => section.level)
      : (["UNDERGRADUATE", "POSTGRADUATE"] as EducationLevel[]);
  const headers = levels.map((level) =>
    level === "UNDERGRADUATE" ? "Undergraduate" : "Postgraduate"
  );
  const both = levels.length > 1;
  const subjectTail = both
    ? "Undergraduate and Postgraduate"
    : headers[0];
  const opening = `We are pleased to invite you to participate in the ${themedCompetition(copy)}. The competition will be held online, with the Virtual Grand Finale and Closing Ceremony on ${copy.closingCeremony || "the announced closing date"}.`;
  const aboutCategories = both
    ? "The competition has two categories, and the requirements differ for each. Please refer to the details for your category below."
    : "Please refer to the details for your category below.";
  const posterNote = options.poster ? " The official poster is attached." : "";
  const about = `${copy.name} builds on KLIIC and i-CPEX. It offers a multidisciplinary platform to share projects and research ideas and to engage with academic and industry evaluators. ${aboutCategories}${posterNote}`;

  const docsFor = (level: EducationLevel) =>
    requirementsForLevel(options.documentRequirements, level);
  const kindOf = (requirement: DocumentRequirement) => {
    const name = requirement.name.trim().toLowerCase();
    if (name.includes("abstract")) return "abstract" as const;
    if (name.includes("paper")) return "paper" as const;
    return "presentation" as const;
  };
  const requirementFlag = (requirement: DocumentRequirement) => {
    const when =
      uploadTiming(requirement) === "BEFORE_PAYMENT"
        ? ", submitted during registration"
        : "";
    return `${requirement.required ? "Compulsory" : "Optional"}${when}`;
  };
  const cellFor = (
    level: EducationLevel,
    kind: "abstract" | "paper" | "presentation"
  ) => {
    const matched = docsFor(level).filter((requirement) => kindOf(requirement) === kind);
    if (matched.length === 0) return "";
    if (kind === "abstract") return matched.map(requirementFlag).join("; ");
    return matched
      .map(
        (requirement) =>
          `${requirement.name.trim()} (${requirement.required ? "compulsory" : "optional"})`
      )
      .join("; ");
  };
  const tracksFor = (level: EducationLevel) => {
    const tracks =
      options.trackSections
        .find((section) => section.level === level)
        ?.tracks.map((name) => name.trim())
        .filter(Boolean) ?? [];
    return tracks.length > 0
      ? tracks.join("\n")
      : "See the registration website for available tracks";
  };
  const judged = (level: EducationLevel) => {
    if (level === "UNDERGRADUATE") {
      return copy.judgingPeriod
        ? `Judges evaluate your video and abstract from ${copy.judgingPeriod}. No live session is required.`
        : "Judges evaluate your video and abstract. No live session is required.";
    }
    return copy.judgingPeriod
      ? `You present live for 5 minutes on Microsoft Teams on ${copy.judgingPeriod}. Judges award marks during your session.`
      : "You present live for 5 minutes on Microsoft Teams. Judges award marks during your session.";
  };
  const awards = (level: EducationLevel) =>
    level === "UNDERGRADUATE"
      ? "Best Video, Best Abstract and Best Paper"
      : "Best Presenter, Best Poster (Single Slide) and Best Paper";
  const presentationNames = (level: EducationLevel) =>
    docsFor(level)
      .filter((requirement) => kindOf(requirement) === "presentation")
      .map((requirement) => requirement.name.trim())
      .filter(Boolean)
      .join(", ");
  const paperDeadline = (level: EducationLevel) => {
    const papers = docsFor(level).filter((requirement) => kindOf(requirement) === "paper");
    if (papers.length === 0) return "";
    const optional = papers.every((requirement) => !requirement.required);
    if (!copy.paymentDeadline) return optional ? "Optional" : "See the published deadline";
    return optional ? `${copy.paymentDeadline} (optional)` : copy.paymentDeadline;
  };

  const rows = (
    entries: { label: string; cells: string[] }[]
  ) => entries.filter((row) => row.cells.some((cell) => cell.trim()));
  const whoRows = rows([
    {
      label: "Competition",
      cells: levels.map((level) => streamNameForLevel(copy, level)),
    },
    {
      label: "Open to",
      cells: levels.map((level) =>
        level === "UNDERGRADUATE"
          ? "Undergraduate students"
          : "Master's and PhD students (assessed separately)"
      ),
    },
    { label: "Tracks", cells: levels.map(tracksFor) },
  ]);
  const submitRows = rows([
    { label: "Abstract", cells: levels.map((level) => cellFor(level, "abstract")) },
    {
      label: "Presentation",
      cells: levels.map((level) => cellFor(level, "presentation")),
    },
    { label: "Full paper", cells: levels.map((level) => cellFor(level, "paper")) },
    { label: "How you are judged", cells: levels.map(judged) },
    { label: "Awards", cells: levels.map(awards) },
  ]);
  const dateRows = rows([
    {
      label: "Registration and abstract submission",
      cells: levels.map(() => options.registrationPeriod),
    },
    {
      label: "Payment deadline",
      cells: levels.map(() => copy.paymentDeadline),
    },
    { label: "Presentation submission", cells: levels.map(presentationNames) },
    { label: "Full paper submission", cells: levels.map(paperDeadline) },
    {
      label: "Judging",
      cells: levels.map((level) =>
        level === "UNDERGRADUATE"
          ? copy.judgingPeriod
            ? `${copy.judgingPeriod} (video and abstract)`
            : "Video and abstract"
          : copy.judgingPeriod
            ? `${copy.judgingPeriod} (live presentation)`
            : "Live presentation"
      ),
    },
    {
      label: "Closing Ceremony and result announcement",
      cells: levels.map(() => copy.closingCeremony),
    },
  ]);

  const tableHtml = (tableRows: { label: string; cells: string[] }[]) =>
    `<table cellpadding="6" cellspacing="0" style="border-collapse:collapse"><tr><th style="border:1px solid #ccc;text-align:left"></th>${headers
      .map(
        (header) =>
          `<th style="border:1px solid #ccc;text-align:left">${escapeHtml(header)}</th>`
      )
      .join("")}</tr>${tableRows
      .map(
        (row) =>
          `<tr><td style="border:1px solid #ccc;vertical-align:top">${escapeHtml(row.label)}</td>${row.cells
            .map(
              (cell) =>
                `<td style="border:1px solid #ccc;vertical-align:top">${escapeHtml(cell).replace(/\n/g, "<br>")}</td>`
            )
            .join("")}</tr>`
      )
      .join("")}</table>`;
  const tableText = (tableRows: { label: string; cells: string[] }[]) =>
    [
      ["", ...headers].join(" | "),
      ...tableRows.map((row) =>
        [row.label, ...row.cells.map((cell) => cell.replace(/\n/g, ", "))].join(" | ")
      ),
    ].join("\n");

  const paymentNote = copy.paymentDeadline
    ? `Payment details will be provided in the Letter of Acceptance after you register. Payment deadline: ${copy.paymentDeadline}.`
    : "Payment details will be provided in the Letter of Acceptance after you register.";
  const why = [
    "Present your work to a wider audience and receive feedback from academic and industry evaluators",
    "Compete for awards in your category (see section 2)",
    "Have your abstract published in an ISBN abstract book",
    "Have your full paper reviewed for possible publication in a special issue of the Journal of Computing Technologies and Creative Content (JTeC), subject to peer review and editorial acceptance",
  ];
  const contacts = [
    levels.includes("UNDERGRADUATE") && ugMailboxAddress()
      ? `Undergraduate: ${ugMailboxAddress()}`
      : "",
    levels.includes("POSTGRADUATE") && pgMailboxAddress()
      ? `Postgraduate: ${pgMailboxAddress()}`
      : "",
    optionalEnv("SECRETARIAT_PHONE")
      ? `Phone: ${optionalEnv("SECRETARIAT_PHONE")}`
      : "",
  ].filter(Boolean);
  const close =
    "Please share this invitation with your friends and colleagues, and we look forward to your participation.";

  // One letter covers every open category, so it goes out from the undergraduate mailbox.
  await sendMail({
    to: options.to,
    subject: `Invitation: ${copy.name} (${subjectTail})`,
    html: joinHtml([
      "<p>Dear Students and Colleagues,</p>",
      INTRO_HTML,
      `<p>${escapeHtml(opening)}</p>`,
      `<p>${escapeHtml(about)}</p>`,
      `<p>Register here: <a href="${escapeHtml(options.registerUrl)}">${escapeHtml(options.registerUrl)}</a></p>`,
      "<p><strong>1. Who can participate</strong></p>",
      tableHtml(whoRows),
      "<p><strong>2. What you need to submit</strong></p>",
      tableHtml(submitRows),
      "<p><strong>3. Important dates</strong></p>",
      tableHtml(dateRows),
      "<p><strong>4. Registration fee</strong></p>",
      "<p>UniKL MIIT and other UniKL campuses: RM100.00</p>",
      `<p>${escapeHtml(paymentNote)}</p>`,
      "<p><strong>5. Why participate</strong></p>",
      `<ul>${why.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`,
      contacts.length ? "<p><strong>6. Contact us</strong></p>" : "",
      contacts.length
        ? `<p>${contacts.map((line) => escapeHtml(line)).join("<br>")}</p>`
        : "",
      `<p>${escapeHtml(close)}</p>`,
      signOffHtml(copy),
    ]),
    text: joinText([
      "Dear Students and Colleagues,",
      INTRO_TEXT,
      opening,
      about,
      `Register here: ${options.registerUrl}`,
      `1. Who can participate\n${tableText(whoRows)}`,
      `2. What you need to submit\n${tableText(submitRows)}`,
      `3. Important dates\n${tableText(dateRows)}`,
      `4. Registration fee\nUniKL MIIT and other UniKL campuses: RM100.00\n${paymentNote}`,
      `5. Why participate\n${why.map((line) => `- ${line}`).join("\n")}`,
      contacts.length ? `6. Contact us\n${contacts.join("\n")}` : "",
      close,
      signOffText(copy),
    ]),
    attachments: options.poster
      ? [
          {
            filename: options.poster.filename,
            content: options.poster.content,
            contentType: options.poster.contentType,
          },
        ]
      : undefined,
  });
}

export async function sendPaymentReminderEmail(options: {
  to: string;
  submissionNumber: string;
  amount: number;
  currency: Currency;
  payUrl: string;
  /** True when only an underpaid balance is outstanding. */
  isBalance: boolean;
  letter: PaymentLetter;
  educationLevel: EducationLevel;
  copy: CompetitionEmailCopy;
}) {
  const { copy } = options;
  if (options.educationLevel === "POSTGRADUATE") {
    const contact = pgContactSentence();
    const due = formatMoney(options.amount, options.currency);
    const instructions = paymentInstructions(copy.name, options.submissionNumber);
    const link = uploadLink(options.payUrl, "Upload your proof of payment");
    const details = detailList([
      ["Registration ID", options.letter.registrationNumber],
      ["Category", options.letter.categoryLabel],
      ["Fee", due],
    ]);
    const opening = options.isBalance
      ? `We hope you are doing well. This is a gentle reminder that the remaining balance of ${due} for the entry below has not yet been received.`
      : "We hope you are doing well. This is a gentle reminder that we have not yet received the registration fee for the entry below.";
    const paymentNote = `${pgPayBy(copy)} After payment, open the link below to upload your proof of payment.`;
    const judging =
      "Entries without confirmed payment will not proceed to the live presentation and judging.";
    const alreadyPaid =
      "If you have already submitted your proof of payment, please disregard this reminder.";
    await sendMail({
      to: options.to,
      educationLevel: "POSTGRADUATE",
      subject: `Friendly Reminder: ${copy.name} Registration Fee Payment (Postgraduate)`,
      html: joinHtml([
        PG_INTRO_HTML,
        PG_PARTICIPANTS.html,
        `<p>${escapeHtml(opening)}</p>`,
        details.html,
        `<ul>${PG_FEE_LINES.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`,
        instructions.html,
        `<p>${escapeHtml(paymentNote)}</p>`,
        link.html,
        `<p>${escapeHtml(judging)}</p>`,
        `<p>${escapeHtml(alreadyPaid)}</p>`,
        contact ? `<p>${escapeHtml(contact)}</p>` : "",
        "<p>Thank you.</p>",
        pgSignOffHtml(copy),
      ]),
      text: joinText([
        PG_INTRO_TEXT,
        PG_PARTICIPANTS.text,
        opening,
        details.text,
        PG_FEE_LINES.join("\n"),
        instructions.text,
        paymentNote,
        link.text,
        judging,
        alreadyPaid,
        contact,
        "Thank you.",
        pgSignOffText(copy),
      ]),
    });
    return;
  }
  const contact = ugContactSentence();
  const due = formatMoney(options.amount, options.currency);
  const instructions = paymentInstructions(copy.name, options.submissionNumber);
  const link = uploadLink(options.payUrl, "Upload your proof of payment");
  const details = detailList([
    ["Registration ID", options.letter.registrationNumber],
    ["Category", options.letter.categoryLabel],
    ["Fee", due],
  ]);
  const opening = options.isBalance
    ? `We hope you are doing well. This is a gentle reminder that the remaining balance of ${due} for the entry below has not yet been received.`
    : "We hope you are doing well. This is a gentle reminder that we have not yet received the registration fee for the entry below.";
  const paymentNote = `${pgPayBy(copy)} After payment, open the link below to upload your proof of payment.`;
  const judging = "Entries without confirmed payment will not proceed to judging.";
  const alreadyPaid =
    "If you have already submitted your proof of payment, please disregard this reminder.";
  await sendMail({
    to: options.to,
    educationLevel: "UNDERGRADUATE",
    subject: `Friendly Reminder: ${copy.name} Registration Fee Payment (Undergraduate)`,
    html: joinHtml([
      PG_INTRO_HTML,
      PG_PARTICIPANTS.html,
      `<p>${escapeHtml(opening)}</p>`,
      details.html,
      `<ul>${PG_FEE_LINES.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`,
      instructions.html,
      `<p>${escapeHtml(paymentNote)}</p>`,
      link.html,
      `<p>${escapeHtml(judging)}</p>`,
      `<p>${escapeHtml(alreadyPaid)}</p>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      "<p>Thank you.</p>",
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      PG_PARTICIPANTS.text,
      opening,
      details.text,
      PG_FEE_LINES.join("\n"),
      instructions.text,
      paymentNote,
      link.text,
      judging,
      alreadyPaid,
      contact,
      "Thank you.",
      pgSignOffText(copy),
    ]),
  });
}

export async function sendLivePresentationInviteEmail(options: {
  to: string;
  participantName: string;
  registrationNumber: string;
  trackName: string;
  projectTitle: string;
  presentationOrder: number;
  sessionDate: Date;
  sessionTime: string;
  platform: string;
  meetingUrl: string;
  replyBy: Date;
  joinMinutes: number;
  copy: CompetitionEmailCopy;
}) {
  const { copy } = options;
  const contact = pgContactSentence();
  const sessionDate = formatEmailDate(options.sessionDate);
  const sessionTime = formatEmailTime(options.sessionTime);
  const replyBy = formatEmailDate(options.replyBy);
  const displayName = `${options.registrationNumber} – ${options.participantName.trim() || "Participant"}`;
  const opening = `Congratulations! We are pleased to invite you to present at the ${copy.name} 5MT Live Presentation.`;
  const details = detailList([
    ["Registration ID", options.registrationNumber],
    ["Research Title", options.projectTitle],
    ["Category", options.trackName],
    [
      "Date and time",
      [sessionDate, sessionTime ? `${sessionTime} (GMT+8)` : ""].filter(Boolean).join(", "),
    ],
    ["Platform", `${options.platform}: ${options.meetingUrl}`],
    ["Your slot", String(options.presentationOrder)],
  ]);
  const rules = [
    "Present in English within five (5) minutes; poems, raps and songs are not permitted",
    "Use only the single slide you submitted; videos and props are not allowed",
    `Join ${options.joinMinutes} minutes early with a working camera and microphone; set your display name as “${displayName}”`,
    "Judges award marks during the session; Master's and PhD participants are assessed separately",
  ];
  const confirm = `Please confirm your attendance by ${replyBy}.`;
  const close = "All the best!";
  const rulesHtml = `<ul>${rules.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`;
  const meetingLink = {
    text: options.meetingUrl,
    html: `<p><a href="${escapeHtml(options.meetingUrl)}">Join the live session</a></p>`,
  };

  await sendMail({
    to: options.to,
    educationLevel: "POSTGRADUATE",
    subject: `Invitation: ${copy.name} 5MT Live Presentation`,
    html: joinHtml([
      PG_INTRO_HTML,
      PG_PARTICIPANTS.html,
      `<p>${escapeHtml(opening)}</p>`,
      details.html,
      meetingLink.html,
      rulesHtml,
      `<p>${escapeHtml(confirm)}</p>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      `<p>${escapeHtml(close)}</p>`,
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      PG_PARTICIPANTS.text,
      opening,
      details.text,
      meetingLink.text,
      rules.map((line) => `- ${line}`).join("\n"),
      confirm,
      contact,
      close,
      pgSignOffText(copy),
    ]),
  });
}

function bulletList(lines: string[]) {
  return {
    text: lines.map((line) => `- ${line}`).join("\n"),
    html: `<ul>${lines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`,
  };
}

function ceremonyMinutePhrase(joinMinutes: number) {
  return `${joinMinutes} minute${joinMinutes === 1 ? "" : "s"}`;
}

/** Shared date, time, mode, and place block for both closing-ceremony letters. */
function closingCeremonyEvent(options: {
  date: Date;
  time: string;
  mode: ClosingCeremonyMode;
  platform?: string;
  meetingUrl?: string;
  venue?: string;
}) {
  const sessionTime = formatEmailTime(options.time);
  const rows: Array<[string, string]> = [
    ["Date", formatEmailDate(options.date)],
    ["Time", sessionTime ? `${sessionTime} (Malaysia Time, GMT+8)` : ""],
    ["Mode", CLOSING_CEREMONY_MODE_LABELS[options.mode]],
  ];
  if (options.mode === "ONLINE") {
    rows.push(
      ["Platform", options.platform ?? ""],
      ["Meeting Link", options.meetingUrl ?? ""]
    );
  } else {
    rows.push(["Venue", options.venue ?? ""]);
  }
  const details = detailList(rows);
  const meetingUrl = options.mode === "ONLINE" ? options.meetingUrl?.trim() : "";
  const meeting = meetingUrl
    ? {
        text: meetingUrl,
        html: `<p><a href="${escapeHtml(meetingUrl)}">Join the closing ceremony</a></p>`,
      }
    : { text: "", html: "" };
  return { details, meeting };
}

export async function sendClosingCeremonyParticipantEmail(options: {
  to: string;
  participantName: string;
  registrationNumber: string;
  educationLevel: EducationLevel;
  date: Date;
  time: string;
  mode: ClosingCeremonyMode;
  platform?: string;
  meetingUrl?: string;
  venue?: string;
  replyBy: Date;
  joinMinutes: number;
  attendanceUrl: string;
  copy: CompetitionEmailCopy;
}) {
  const { copy } = options;
  if (options.educationLevel === "POSTGRADUATE") {
    const contact = pgContactSentence();
    const replyBy = formatEmailDate(options.replyBy);
    const event = closingCeremonyEvent(options);
    const opening = `We are pleased to invite you to the ${copy.name} Closing Ceremony and Result Announcement.`;
    const awards =
      "Awards: Best Abstract, Best Poster, Best Presenter and Best Paper.";
    const attend = `Please register your attendance at ${options.attendanceUrl} by ${replyBy}.`;
    const close = "We hope to see you there!";
    await sendMail({
      to: options.to,
      educationLevel: "POSTGRADUATE",
      subject: `Invitation: ${copy.name} Closing Ceremony (Postgraduate)`,
      html: joinHtml([
        PG_INTRO_HTML,
        PG_PARTICIPANTS.html,
        `<p>${escapeHtml(opening)}</p>`,
        event.details.html,
        event.meeting.html,
        `<p>${escapeHtml(awards)}</p>`,
        `<p>Please register your attendance at <a href="${escapeHtml(options.attendanceUrl)}">${escapeHtml(options.attendanceUrl)}</a> by ${escapeHtml(replyBy)}.</p>`,
        contact ? `<p>${escapeHtml(contact)}</p>` : "",
        `<p>${escapeHtml(close)}</p>`,
        pgSignOffHtml(copy),
      ]),
      text: joinText([
        PG_INTRO_TEXT,
        PG_PARTICIPANTS.text,
        opening,
        event.details.text,
        event.meeting.text,
        awards,
        attend,
        contact,
        close,
        pgSignOffText(copy),
      ]),
    });
    return;
  }
  const contact = ugContactSentence();
  const replyBy = formatEmailDate(options.replyBy);
  const event = closingCeremonyEvent(options);
  const opening = `We are pleased to invite you to the ${copy.name} Closing Ceremony and Result Announcement.`;
  const awards = "Awards: Best Video, Best Abstract and Best Paper.";
  const attend = `Please register your attendance at ${options.attendanceUrl} by ${replyBy}.`;
  const close = "We hope to see you there!";
  await sendMail({
    to: options.to,
    educationLevel: "UNDERGRADUATE",
    subject: `Invitation: ${copy.name} Closing Ceremony (Undergraduate)`,
    html: joinHtml([
      PG_INTRO_HTML,
      PG_PARTICIPANTS.html,
      `<p>${escapeHtml(opening)}</p>`,
      event.details.html,
      event.meeting.html,
      `<p>${escapeHtml(awards)}</p>`,
      `<p>Please register your attendance at <a href="${escapeHtml(options.attendanceUrl)}">${escapeHtml(options.attendanceUrl)}</a> by ${escapeHtml(replyBy)}.</p>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      `<p>${escapeHtml(close)}</p>`,
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      PG_PARTICIPANTS.text,
      opening,
      event.details.text,
      event.meeting.text,
      awards,
      attend,
      contact,
      close,
      pgSignOffText(copy),
    ]),
  });
}

export async function sendClosingCeremonyJudgeEmail(options: {
  to: string;
  judgeName: string;
  educationLevel: EducationLevel;
  date: Date;
  time: string;
  mode: ClosingCeremonyMode;
  platform?: string;
  meetingUrl?: string;
  venue?: string;
  replyBy: Date;
  copy: CompetitionEmailCopy;
}) {
  const { copy } = options;
  if (options.educationLevel === "POSTGRADUATE") {
    const greet = greeting(options.judgeName);
    const contact = pgContactSentence();
    const replyBy = formatEmailDate(options.replyBy);
    const event = closingCeremonyEvent(options);
    const opening =
      "Thank you for your contribution as a judge. We are pleased to invite you to the Closing Ceremony and Result Announcement.";
    const confirm = `Kindly confirm your attendance by ${replyBy}.`;
    const close = "We hope to see you there.";
    await sendMail({
      to: options.to,
      educationLevel: "POSTGRADUATE",
      subject: `Invitation: ${copy.name} Closing Ceremony – Postgraduate Judges`,
      html: joinHtml([
        PG_INTRO_HTML,
        greet.html,
        `<p>${escapeHtml(opening)}</p>`,
        event.details.html,
        event.meeting.html,
        `<p>${escapeHtml(confirm)}</p>`,
        contact ? `<p>${escapeHtml(contact)}</p>` : "",
        `<p>${escapeHtml(close)}</p>`,
        pgSignOffHtml(copy),
      ]),
      text: joinText([
        PG_INTRO_TEXT,
        greet.text,
        opening,
        event.details.text,
        event.meeting.text,
        confirm,
        contact,
        close,
        pgSignOffText(copy),
      ]),
    });
    return;
  }
  const contact = ugContactSentence();
  const replyBy = formatEmailDate(options.replyBy);
  const greet = greeting(options.judgeName);
  const event = closingCeremonyEvent(options);
  const opening =
    "Thank you for your contribution as a judge. We are pleased to invite you to the Closing Ceremony and Result Announcement.";
  const confirm = `Kindly confirm your attendance by ${replyBy}.`;
  const close = "We hope to see you there.";
  await sendMail({
    to: options.to,
    educationLevel: "UNDERGRADUATE",
    subject: `Invitation: ${copy.name} Closing Ceremony – Undergraduate Judges`,
    html: joinHtml([
      PG_INTRO_HTML,
      greet.html,
      `<p>${escapeHtml(opening)}</p>`,
      event.details.html,
      event.meeting.html,
      `<p>${escapeHtml(confirm)}</p>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      `<p>${escapeHtml(close)}</p>`,
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      greet.text,
      opening,
      event.details.text,
      event.meeting.text,
      confirm,
      contact,
      close,
      pgSignOffText(copy),
    ]),
  });
}

function documentNamePhrase(requirements: DocumentRequirement[]) {
  const names = requirements
    .map((requirement) => requirement.name.trim())
    .filter(Boolean);
  if (names.length === 0) return "Document";
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

function paperPublicationNote(requirements: DocumentRequirement[]) {
  const hasPaper = requirements.some((requirement) =>
    requirement.name.trim().toLowerCase().includes("paper")
  );
  if (!hasPaper) return "";
  return "If you submitted a full paper, it will be considered for publication in a special issue of the Journal of Computing Technologies and Creative Content (JTeC), subject to peer review and editorial acceptance. Please note that the journal review process is separate from the main competition evaluation.";
}

/** Upload link emailed once payment is confirmed, and again when the secretariat reminds. */
export async function sendDocumentUploadReminderEmail(options: {
  to: string;
  participantName: string;
  registrationNumber: string;
  trackName: string;
  projectTitle: string;
  educationLevel: EducationLevel;
  uploadUrl: string;
  requirements: DocumentRequirement[];
  copy: CompetitionEmailCopy;
}) {
  const { copy } = options;
  if (options.educationLevel === "POSTGRADUATE") {
    const contact = pgContactSentence();
    const phrase = documentNamePhrase(options.requirements);
    const details = detailList([
      ["Registration ID", options.registrationNumber],
      ["Research Title", options.projectTitle],
      ["Category", options.trackName || streamNameForLevel(copy, "POSTGRADUATE")],
    ]);
    const due = copy.paymentDeadline
      ? `Please submit the following by ${copy.paymentDeadline}:`
      : "Please submit the following:";
    const items = options.requirements
      .map((requirement) => {
        const optional = requirement.required ? "compulsory" : "optional";
        return `${requirement.name.trim()} (${optional})`;
      })
      .join("\n");
    const link = uploadLink(options.uploadUrl, "Submission link");
    const opening =
      "We hope you are doing well. This is a gentle reminder to submit your work for the entry below.";
    const close = "We look forward to receiving your research submission soon!";
    await sendMail({
      to: options.to,
      educationLevel: "POSTGRADUATE",
      subject: `Friendly Reminder: ${copy.name} Submission Deadline for ${phrase}`,
      html: joinHtml([
        PG_INTRO_HTML,
        PG_PARTICIPANTS.html,
        `<p>${escapeHtml(opening)}</p>`,
        details.html,
        `<p>${escapeHtml(due)}</p>`,
        `<ul>${options.requirements
          .map((requirement) => {
            const optional = requirement.required ? "compulsory" : "optional";
            return `<li>${escapeHtml(requirement.name.trim())} (${optional})</li>`;
          })
          .join("")}</ul>`,
        link.html,
        contact ? `<p>${escapeHtml(contact)}</p>` : "",
        `<p>${escapeHtml(close)}</p>`,
        pgSignOffHtml(copy),
      ]),
      text: joinText([
        PG_INTRO_TEXT,
        PG_PARTICIPANTS.text,
        opening,
        details.text,
        due,
        items,
        link.text,
        contact,
        close,
        pgSignOffText(copy),
      ]),
    });
    return;
  }
  const contact = ugContactSentence();
  const phrase = documentNamePhrase(options.requirements);
  const details = detailList([
    ["Registration ID", options.registrationNumber],
    ["Category", options.trackName],
    ["Project Title", options.projectTitle],
  ]);
  const due = copy.paymentDeadline
    ? `Submission deadline: ${copy.paymentDeadline}`
    : "Please submit by the published deadline.";
  const items = options.requirements
    .map((requirement) => {
      const optional = requirement.required ? "compulsory" : "optional";
      return `${requirement.name.trim()} (${optional})`;
    })
    .join("\n");
  const link = uploadLink(options.uploadUrl, "Upload your documents");
  const opening =
    "We hope you are doing well. This is a gentle reminder that we have not yet received your submission.";
  const close = "We look forward to receiving your project submission soon!";
  await sendMail({
    to: options.to,
    educationLevel: "UNDERGRADUATE",
    subject: `Friendly Reminder: ${copy.name} Submission Deadline for ${phrase}`,
    html: joinHtml([
      PG_INTRO_HTML,
      PG_PARTICIPANTS.html,
      `<p>${escapeHtml(opening)}</p>`,
      details.html,
      `<p>${escapeHtml(due)}</p>`,
      `<p>${escapeHtml(items).replace(/\n/g, "<br>")}</p>`,
      link.html,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      `<p>${escapeHtml(close)}</p>`,
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      PG_PARTICIPANTS.text,
      opening,
      details.text,
      due,
      items,
      link.text,
      contact,
      close,
      pgSignOffText(copy),
    ]),
  });
}

/** Sent when the participant submits the after-payment documents. */
export async function sendDocumentSubmissionReceivedEmail(options: {
  to: string;
  participantName: string;
  registrationNumber: string;
  trackName: string;
  projectTitle: string;
  educationLevel: EducationLevel;
  requirements: DocumentRequirement[];
  /** Requirement ids that were included in this submission. */
  receivedIds: string[];
  receivedAt: Date;
  copy: CompetitionEmailCopy;
}) {
  const { copy } = options;
  if (options.educationLevel === "POSTGRADUATE") {
    const contact = pgContactSentence();
    const receivedOn = formatEmailDate(options.receivedAt);
    const received = new Set(options.receivedIds);
    const items = options.requirements.map((requirement) => {
      const optional = requirement.required ? "" : " (optional)";
      const status = received.has(requirement.id)
        ? `Received on ${receivedOn}`
        : "Not submitted";
      return `${requirement.name.trim()}${optional}: ${status}`;
    });
    const details = detailList([
      ["Registration ID", options.registrationNumber],
      ["Research Title", options.projectTitle],
      ["Category", options.trackName || streamNameForLevel(copy, "POSTGRADUATE")],
      ...options.requirements.map((requirement): [string, string] => {
        const status = received.has(requirement.id)
          ? `Received on ${receivedOn}`
          : "Not submitted";
        return [requirement.name.trim(), status];
      }),
    ]);
    const opening =
      "Thank you. We are pleased to confirm that we have received your submission.";
    const live = pgLivePresentationWhen(copy);
    const close = "Thank you, and all the best!";
    await sendMail({
      to: options.to,
      educationLevel: "POSTGRADUATE",
      subject: `${copy.name}: Submission Received (Postgraduate)`,
      html: joinHtml([
        PG_INTRO_HTML,
        PG_PARTICIPANTS.html,
        `<p>${escapeHtml(opening)}</p>`,
        details.html,
        `<p>${escapeHtml(live)}</p>`,
        contact ? `<p>${escapeHtml(contact)}</p>` : "",
        `<p>${escapeHtml(close)}</p>`,
        pgSignOffHtml(copy),
      ]),
      text: joinText([
        PG_INTRO_TEXT,
        PG_PARTICIPANTS.text,
        opening,
        details.text,
        items.join("\n"),
        live,
        contact,
        close,
        pgSignOffText(copy),
      ]),
    });
    return;
  }
  const contact = ugContactSentence();
  const details = detailList([
    ["Registration ID", options.registrationNumber],
    ["Project Title", options.projectTitle],
  ]);
  const received = new Set(options.receivedIds);
  const items = options.requirements.map((requirement) => {
    const status = received.has(requirement.id) ? "Received" : "Not submitted";
    return `${requirement.name.trim()}: ${status}`;
  });
  const opening = "Thank you. We have received your submission.";
  const judging = ugJudgingWhen(copy);
  const close = "Thank you, and all the best!";
  await sendMail({
    to: options.to,
    educationLevel: "UNDERGRADUATE",
    subject: `${copy.name}: Submission Received (Undergraduate)`,
    html: joinHtml([
      PG_INTRO_HTML,
      PG_PARTICIPANTS.html,
      `<p>${escapeHtml(opening)}</p>`,
      details.html,
      `<p>${escapeHtml(items.join("\n")).replace(/\n/g, "<br>")}</p>`,
      `<p>${escapeHtml(judging)}</p>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      `<p>${escapeHtml(close)}</p>`,
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      PG_PARTICIPANTS.text,
      opening,
      details.text,
      items.join("\n"),
      judging,
      contact,
      close,
      pgSignOffText(copy),
    ]),
  });
}

export async function sendParticipantVerificationEmail(options: {
  to: string;
  name: string;
  verifyUrl: string;
}) {
  const name = options.name.trim() || "there";
  await sendMail({
    to: options.to,
    educationLevel: "UNDERGRADUATE",
    subject: "Verify your I-CRIVE account",
    html: `
      <p>Hello ${escapeHtml(name)},</p>
      <p>Confirm your email address to register for I-CRIVE 2027. This link expires in 24 hours.</p>
      <p><a href="${escapeHtml(options.verifyUrl)}">Verify email</a></p>
      <p>If you did not create an account, you can ignore this email.</p>
    `,
    text: `Hello ${name},\n\nConfirm your email address to register for I-CRIVE 2027. This link expires in 24 hours.\n\n${options.verifyUrl}\n\nIf you did not create an account, you can ignore this email.`,
  });
}

export async function sendParticipantPasswordResetEmail(options: {
  to: string;
  name: string;
  resetUrl: string;
}) {
  const name = options.name.trim() || "there";
  await sendMail({
    to: options.to,
    educationLevel: "UNDERGRADUATE",
    subject: "Reset your I-CRIVE password",
    html: `
      <p>Hello ${escapeHtml(name)},</p>
      <p>Use the link below to choose a new password. This link expires in 1 hour.</p>
      <p><a href="${escapeHtml(options.resetUrl)}">Reset password</a></p>
      <p>If you did not ask for this, you can ignore this email.</p>
    `,
    text: `Hello ${name},\n\nChoose a new password (this link expires in 1 hour):\n${options.resetUrl}\n\nIf you did not ask for this, you can ignore this email.`,
  });
}

export async function sendPostgradJudgeWelcomeEmail(options: {
  to: string;
  copy: CompetitionEmailCopy;
  whatsAppUrl: string;
  headJudgeName: string;
}) {
  const { copy } = options;
  const opening = `Welcome to the ${copy.formalName} (${copy.name}). Judging is based on the live presentation only${copy.judgingPeriod ? `, held on ${copy.judgingPeriod}` : ""}. Judges must award marks during the session.`;
  const group = uploadLink(options.whatsAppUrl, "Join the judges WhatsApp group");
  const letter =
    "We shall email your appointment letter and/or certificate separately.";
  const close =
    "Happy judging! We wish you a smooth and successful judging process.";
  const signOff = `Best regards,\n${options.headJudgeName}\nHead Judge, ${copy.name}\nUniKL MIIT`;
  await sendMail({
    to: options.to,
    educationLevel: "POSTGRADUATE",
    subject: `Welcoming the Judges for ${copy.name} (Postgraduate)`,
    html: joinHtml([
      "<p>Assalamualaikum and greetings, respected Dato' / Prof. / Dr. / Sir / Madam,</p>",
      `<p>Dear all ${escapeHtml(copy.name)} Judges,</p>`,
      `<p>${escapeHtml(opening)}</p>`,
      "<p>In the meantime, please join the judges WhatsApp group via this link:</p>",
      group.html,
      `<p>${escapeHtml(letter)}</p>`,
      `<p>${escapeHtml(close)}</p>`,
      `<p>Best regards,<br>${escapeHtml(options.headJudgeName)}<br>Head Judge, ${escapeHtml(copy.name)}<br>UniKL MIIT</p>`,
    ]),
    text: joinText([
      "Assalamualaikum and greetings, respected Dato' / Prof. / Dr. / Sir / Madam,",
      `Dear all ${copy.name} Judges,`,
      opening,
      "In the meantime, please join the judges WhatsApp group via this link:",
      group.text,
      letter,
      close,
      signOff,
    ]),
  });
}

export async function sendPostgradJudgingArrangementsEmail(options: {
  to: string;
  judgeName: string;
  copy: CompetitionEmailCopy;
  trackName: string;
  sessionDate: string;
  sessionTime: string;
  meetingUrl: string;
  evaluationFormUrl: string;
  assignments: { registrationNumber: string; title: string; levelSlot: string }[];
  rubric?: { filename: string; content: Buffer; contentType?: string };
}) {
  const { copy } = options;
  const greet = greeting(options.judgeName);
  const contact = pgContactSentence();
  const details = detailList([
    ["Category", options.trackName],
    ["Judging date", options.sessionDate],
    ["Time", options.sessionTime ? `${options.sessionTime} (GMT+8)` : ""],
    ["Platform", `Microsoft Teams: ${options.meetingUrl}`],
  ]);
  const rows = options.assignments.map(
    (row, index) =>
      `${index + 1}. ${row.registrationNumber} — ${row.title} (${row.levelSlot})`
  );
  const form = uploadLink(options.evaluationFormUrl, "Evaluation form");
  const criteria = [
    "Live presentation (5 minutes, with one slide): problem, objectives, methodology, findings, significance and originality",
    "Delivery: slide visuals, clarity for a non-specialist audience, confidence, pace and time management",
  ];
  const marks =
    "Marks must be submitted during the live session. Master's and PhD participants are assessed separately. Please keep all entries confidential and declare any conflict of interest.";
  const close = `Thank you for your support in making ${copy.name} a success.`;
  await sendMail({
    to: options.to,
    educationLevel: "POSTGRADUATE",
    subject: `${copy.name}: Judging Arrangements (Postgraduate)`,
    html: joinHtml([
      PG_INTRO_HTML,
      greet.html,
      `<p>With reference to our previous email regarding your role as a judge for ${escapeHtml(copy.name)}, here are the judging arrangements. Kindly evaluate the assigned presentations according to the evaluation guidelines.</p>`,
      details.html,
      "<p>Below is the list of presentations to be evaluated:</p>",
      `<ul>${options.assignments
        .map(
          (row, index) =>
            `<li>${index + 1}. ${escapeHtml(row.registrationNumber)} — ${escapeHtml(row.title)} (${escapeHtml(row.levelSlot)})</li>`
        )
        .join("")}</ul>`,
      "<p>The main evaluation criteria are:</p>",
      `<ul>${criteria.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`,
      "<p>Kindly complete the evaluation form. Marks must be submitted during the live session.</p>",
      form.html,
      `<p>${escapeHtml(marks)}</p>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      `<p>${escapeHtml(close)}</p>`,
      pgSignOffHtml(copy, "judges"),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      greet.text,
      `With reference to our previous email regarding your role as a judge for ${copy.name}, here are the judging arrangements. Kindly evaluate the assigned presentations according to the evaluation guidelines.`,
      details.text,
      `Below is the list of presentations to be evaluated:\n${rows.join("\n")}`,
      `The main evaluation criteria are:\n${criteria.map((line) => `- ${line}`).join("\n")}`,
      "Kindly complete the evaluation form. Marks must be submitted during the live session.",
      form.text,
      marks,
      contact,
      close,
      pgSignOffText(copy, "judges"),
    ]),
    attachments: options.rubric
      ? [
          {
            filename: options.rubric.filename,
            content: options.rubric.content,
            contentType: options.rubric.contentType,
          },
        ]
      : undefined,
  });
}

export async function sendPostgradJudgeHonorariumEmail(options: {
  to: string;
  judgeName: string;
  copy: CompetitionEmailCopy;
  amount: string;
  status: string;
  reference: string;
  formUrl?: string;
  formDue?: string;
}) {
  const { copy } = options;
  const greet = greeting(options.judgeName);
  const contact = pgContactSentence();
  const details = detailList([
    ["Honorarium", options.amount],
    ["Status", options.status],
    ["Reference", options.reference],
  ]);
  const form =
    options.formUrl && options.formDue
      ? `If payment details are required, please submit them via ${options.formUrl} by ${options.formDue}.`
      : options.formUrl
        ? `If payment details are required, please submit them via ${options.formUrl}.`
        : "";
  await sendMail({
    to: options.to,
    educationLevel: "POSTGRADUATE",
    subject: `${copy.name}: Judge Honorarium Payment (Postgraduate)`,
    html: joinHtml([
      PG_INTRO_HTML,
      greet.html,
      "<p>Thank you for completing your evaluations. Below are your honorarium details.</p>",
      details.html,
      form ? `<p>${escapeHtml(form)}</p>` : "",
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      "<p>Thank you again.</p>",
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      greet.text,
      "Thank you for completing your evaluations. Below are your honorarium details.",
      details.text,
      form,
      contact,
      "Thank you again.",
      pgSignOffText(copy),
    ]),
  });
}

export async function sendPostgradAppreciationCertificateEmail(options: {
  to: string;
  name: string;
  copy: CompetitionEmailCopy;
  certificateUrl: string;
  correctionBy: string;
  kind: "judge" | "reviewer";
}) {
  const { copy } = options;
  const greet = greeting(options.name);
  const contact = pgContactSentence();
  const role = options.kind === "judge" ? "judge" : "reviewer";
  const team = options.kind === "judge" ? "judges" : "secretariat";
  const link = uploadLink(options.certificateUrl, "Certificate of Appreciation");
  const body = `Thank you for serving as a ${role} for ${copy.name}. Your Certificate of Appreciation is available at the link below.`;
  const correction = options.correctionBy
    ? `Please report any corrections by ${options.correctionBy}.`
    : "Please report any corrections to the secretariat.";
  await sendMail({
    to: options.to,
    educationLevel: "POSTGRADUATE",
    subject: `${copy.name}: Certificate of Appreciation – Postgraduate ${options.kind === "judge" ? "Judge" : "Reviewer"}`,
    html: joinHtml([
      PG_INTRO_HTML,
      greet.html,
      `<p>${escapeHtml(body)}</p>`,
      link.html,
      `<p>${escapeHtml(correction)}</p>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      "<p>We hope to have your support again.</p>",
      pgSignOffHtml(copy, team),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      greet.text,
      body,
      link.text,
      correction,
      contact,
      "We hope to have your support again.",
      pgSignOffText(copy, team),
    ]),
  });
}

export async function sendPostgradReviewingGuidelinesEmail(options: {
  to: string;
  reviewerName: string;
  copy: CompetitionEmailCopy;
  paperCount: number;
  reviewFormUrl: string;
  deadline: string;
}) {
  const { copy } = options;
  const greet = greeting(options.reviewerName);
  const contact = pgContactSentence();
  const details = detailList([
    ["Number of papers", String(options.paperCount)],
    ["Review form", options.reviewFormUrl],
    ["Deadline", options.deadline],
    ["Decision", "Accept / Minor Revision / Major Revision / Reject"],
  ]);
  const form = uploadLink(options.reviewFormUrl, "Review form");
  const points = [
    "Assess the abstract, problem, literature, objectives, methodology, results, discussion, conclusion, organisation, figures and references",
    "Maximum 8 pages, following the official template",
    "Give constructive comments and keep manuscripts confidential",
  ];
  await sendMail({
    to: options.to,
    educationLevel: "POSTGRADUATE",
    subject: `${copy.name}: Reviewing Guidelines (Postgraduate)`,
    html: joinHtml([
      PG_INTRO_HTML,
      greet.html,
      "<p>Below are the instructions for reviewing your assigned full papers.</p>",
      details.html,
      form.html,
      `<ul>${points.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      "<p>Thank you.</p>",
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      greet.text,
      "Below are the instructions for reviewing your assigned full papers.",
      details.text,
      form.text,
      points.map((line) => `- ${line}`).join("\n"),
      contact,
      "Thank you.",
      pgSignOffText(copy),
    ]),
  });
}

export async function sendPostgradParticipantCertificateEmail(options: {
  to: string;
  name: string;
  copy: CompetitionEmailCopy;
  researchTitle: string;
  certificate: string;
  specialAward: string;
  certificateUrl: string;
  correctionBy: string;
}) {
  const { copy } = options;
  const greet = greeting(options.name);
  const contact = pgContactSentence();
  const details = detailList([
    ["Research Title", options.researchTitle],
    ["Certificate", options.certificate],
    ["Special award", options.specialAward || "None"],
  ]);
  const link = uploadLink(options.certificateUrl, "Download your certificate");
  const correction = `Please report any errors in names or titles by ${options.correctionBy}.`;
  await sendMail({
    to: options.to,
    educationLevel: "POSTGRADUATE",
    subject: `${copy.name}: Your Certificate (Postgraduate)`,
    html: joinHtml([
      PG_INTRO_HTML,
      greet.html,
      `<p>Congratulations, and thank you for being part of ${escapeHtml(copy.name)}. Your certificate is ready.</p>`,
      details.html,
      link.html,
      `<p>${escapeHtml(correction)}</p>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      "<p>Congratulations once again!</p>",
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      greet.text,
      `Congratulations, and thank you for being part of ${copy.name}. Your certificate is ready.`,
      details.text,
      link.text,
      correction,
      contact,
      "Congratulations once again!",
      pgSignOffText(copy),
    ]),
  });
}

export async function sendPostgradPrizePaymentEmail(options: {
  to: string;
  winnerName: string;
  copy: CompetitionEmailCopy;
  researchTitle: string;
  awardName: string;
  prize: string;
  formUrl: string;
  formDue: string;
}) {
  const { copy } = options;
  const greet = greeting(options.winnerName);
  const contact = pgContactSentence();
  const details = detailList([
    ["Research Title", options.researchTitle],
    ["Award", options.awardName],
    ["Prize", options.prize],
  ]);
  const form = `Please submit your payment details via ${options.formUrl} by ${options.formDue}.`;
  await sendMail({
    to: options.to,
    educationLevel: "POSTGRADUATE",
    subject: `${copy.name}: Prize Payment for ${options.awardName}`,
    html: joinHtml([
      PG_INTRO_HTML,
      greet.html,
      `<p>Congratulations! Your entry has won an award in ${escapeHtml(copy.name)}.</p>`,
      details.html,
      `<p>${escapeHtml(form)} <a href="${escapeHtml(options.formUrl)}">${escapeHtml(options.formUrl)}</a></p>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      "<p>Well done!</p>",
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      greet.text,
      `Congratulations! Your entry has won an award in ${copy.name}.`,
      details.text,
      form,
      contact,
      "Well done!",
      pgSignOffText(copy),
    ]),
  });
}

export async function sendPostgradOrganisingCommitteeCertificateEmail(options: {
  to: string;
  name: string;
  copy: CompetitionEmailCopy;
  role: string;
  certificateUrl: string;
  correctionBy: string;
}) {
  const { copy } = options;
  const greet = greeting(options.name);
  const details = detailList([
    ["Committee role", options.role],
  ]);
  const link = uploadLink(options.certificateUrl, "Certificate");
  const correction = `Please report any corrections by ${options.correctionBy}.`;
  await sendMail({
    to: options.to,
    educationLevel: "POSTGRADUATE",
    subject: `${copy.name}: Organising Committee Certificate`,
    html: joinHtml([
      PG_INTRO_HTML,
      greet.html,
      `<p>Thank you for your commitment as a member of the ${escapeHtml(copy.name)} organising committee.</p>`,
      details.html,
      link.html,
      `<p>${escapeHtml(correction)}</p>`,
      "<p>Thank you.</p>",
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      greet.text,
      `Thank you for your commitment as a member of the ${copy.name} organising committee.`,
      details.text,
      link.text,
      correction,
      "Thank you.",
      pgSignOffText(copy),
    ]),
  });
}

export async function sendUndergradJudgeWelcomeEmail(options: {
  to: string;
  copy: CompetitionEmailCopy;
  whatsAppUrl: string;
  headJudgeName: string;
}) {
  const { copy } = options;
  const opening = copy.judgingPeriod
    ? `The judging of video presentations and abstracts will take place virtually from ${copy.judgingPeriod}.`
    : "The judging of video presentations and abstracts will take place virtually.";
  const group = uploadLink(options.whatsAppUrl, "Join the judges WhatsApp group");
  const letter =
    "We shall email your appointment letter and/or certificate separately.";
  const close =
    "Happy judging! We wish you a smooth and successful judging process.";
  const signOff = `Best regards,\n${options.headJudgeName}\nHead Judge, ${copy.name}\nUniKL MIIT`;
  await sendMail({
    to: options.to,
    educationLevel: "UNDERGRADUATE",
    subject: `Welcoming the Judges for ${copy.name} (Undergraduate)`,
    html: joinHtml([
      "<p>Assalamualaikum and greetings, respected Dato' / Prof. / Dr. / Sir / Madam,</p>",
      `<p>Dear all ${escapeHtml(copy.name)} Judges,</p>`,
      `<p>${escapeHtml(opening)}</p>`,
      "<p>In the meantime, please join the judges WhatsApp group via this link:</p>",
      group.html,
      `<p>${escapeHtml(letter)}</p>`,
      `<p>${escapeHtml(close)}</p>`,
      `<p>Best regards,<br>${escapeHtml(options.headJudgeName)}<br>Head Judge, ${escapeHtml(copy.name)}<br>UniKL MIIT</p>`,
    ]),
    text: joinText([
      "Assalamualaikum and greetings, respected Dato' / Prof. / Dr. / Sir / Madam,",
      `Dear all ${copy.name} Judges,`,
      opening,
      "In the meantime, please join the judges WhatsApp group via this link:",
      group.text,
      letter,
      close,
      signOff,
    ]),
  });
}

export async function sendUndergradJudgingArrangementsEmail(options: {
  to: string;
  judgeName: string;
  copy: CompetitionEmailCopy;
  trackName: string;
  sessionDate: string;
  sessionTime: string;
  meetingUrl: string;
  evaluationFormUrl: string;
  assignments: { registrationNumber: string; title: string; levelSlot: string }[];
  rubric?: { filename: string; content: Buffer; contentType?: string };
}) {
  const { copy } = options;
  const greet = greeting(options.judgeName);
  const contact = ugContactSentence();
  const deadline = options.sessionDate.trim();
  const time = deadline
    ? `At your convenience, by ${deadline}`
    : "At your convenience";
  const details = detailList([
    ["Category", options.trackName],
    ["Platform", "Online"],
    ["Time", options.sessionTime.trim() ? `${time} (${options.sessionTime.trim()})` : time],
    ["Link", options.meetingUrl],
  ]);
  const rows = options.assignments.map(
    (row, index) => `${index + 1}. ${row.registrationNumber} — ${row.title}`
  );
  const form = uploadLink(options.evaluationFormUrl, "Evaluation form");
  const criteria = [
    "Video: innovation, problem–solution fit, technical quality, demonstration, impact and presentation (10 minutes)",
    "Abstract: clarity, objectives, methodology, results, originality and impact (maximum 250 words, 3–5 keywords)",
  ];
  const marks =
    "Please keep all entries confidential and declare any conflict of interest.";
  const close = `Thank you for your support in making ${copy.name} a success.`;
  await sendMail({
    to: options.to,
    educationLevel: "UNDERGRADUATE",
    subject: `${copy.name}: Judging Arrangements (Undergraduate)`,
    html: joinHtml([
      PG_INTRO_HTML,
      greet.html,
      `<p>With reference to our previous email regarding your role as a judge for ${escapeHtml(copy.name)}, here are the judging arrangements. Kindly evaluate the assigned projects according to the evaluation guidelines.</p>`,
      details.html,
      "<p>Below is the list of projects to be evaluated:</p>",
      `<ul>${options.assignments
        .map(
          (row, index) =>
            `<li>${index + 1}. ${escapeHtml(row.registrationNumber)} — ${escapeHtml(row.title)}</li>`
        )
        .join("")}</ul>`,
      "<p>The main evaluation criteria are:</p>",
      `<ul>${criteria.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`,
      "<p>Kindly complete the evaluation form. The marking rubric is attached.</p>",
      form.html,
      `<p>${escapeHtml(marks)}</p>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      `<p>${escapeHtml(close)}</p>`,
      pgSignOffHtml(copy, "judges"),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      greet.text,
      `With reference to our previous email regarding your role as a judge for ${copy.name}, here are the judging arrangements. Kindly evaluate the assigned projects according to the evaluation guidelines.`,
      details.text,
      `Below is the list of projects to be evaluated:\n${rows.join("\n")}`,
      `The main evaluation criteria are:\n${criteria.map((line) => `- ${line}`).join("\n")}`,
      "Kindly complete the evaluation form. The marking rubric is attached.",
      form.text,
      marks,
      contact,
      close,
      pgSignOffText(copy, "judges"),
    ]),
    attachments: options.rubric
      ? [
          {
            filename: options.rubric.filename,
            content: options.rubric.content,
            contentType: options.rubric.contentType,
          },
        ]
      : undefined,
  });
}

export async function sendUndergradJudgeHonorariumEmail(options: {
  to: string;
  judgeName: string;
  copy: CompetitionEmailCopy;
  amount: string;
  status: string;
  reference: string;
  formUrl?: string;
  formDue?: string;
}) {
  const { copy } = options;
  const greet = greeting(options.judgeName);
  const contact = ugContactSentence();
  const details = detailList([
    ["Honorarium", options.amount],
    ["Status", options.status],
    ["Reference", options.reference],
  ]);
  const form =
    options.formUrl && options.formDue
      ? `If payment details are required, please submit them via ${options.formUrl} by ${options.formDue}.`
      : options.formUrl
        ? `If payment details are required, please submit them via ${options.formUrl}.`
        : "";
  await sendMail({
    to: options.to,
    educationLevel: "UNDERGRADUATE",
    subject: `${copy.name}: Judge Honorarium Payment (Undergraduate)`,
    html: joinHtml([
      PG_INTRO_HTML,
      greet.html,
      "<p>Thank you for completing your evaluations. Below are your honorarium details.</p>",
      details.html,
      form ? `<p>${escapeHtml(form)}</p>` : "",
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      "<p>Thank you again.</p>",
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      greet.text,
      "Thank you for completing your evaluations. Below are your honorarium details.",
      details.text,
      form,
      contact,
      "Thank you again.",
      pgSignOffText(copy),
    ]),
  });
}

export async function sendUndergradAppreciationCertificateEmail(options: {
  to: string;
  name: string;
  copy: CompetitionEmailCopy;
  certificateUrl: string;
  correctionBy: string;
  kind: "judge" | "reviewer";
}) {
  const { copy } = options;
  const greet = greeting(options.name);
  const contact = ugContactSentence();
  const role = options.kind === "judge" ? "judge" : "reviewer";
  const team = options.kind === "judge" ? "judges" : "secretariat";
  const link = uploadLink(options.certificateUrl, "Certificate of Appreciation");
  const body = `Thank you for serving as a ${role} for ${copy.name}. Your Certificate of Appreciation is available at the link below.`;
  const correction = options.correctionBy
    ? `Please report any corrections by ${options.correctionBy}.`
    : "Please report any corrections to the secretariat.";
  await sendMail({
    to: options.to,
    educationLevel: "UNDERGRADUATE",
    subject: `${copy.name}: Certificate of Appreciation – Undergraduate ${options.kind === "judge" ? "Judge" : "Reviewer"}`,
    html: joinHtml([
      PG_INTRO_HTML,
      greet.html,
      `<p>${escapeHtml(body)}</p>`,
      link.html,
      `<p>${escapeHtml(correction)}</p>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      "<p>We hope to have your support again.</p>",
      pgSignOffHtml(copy, team),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      greet.text,
      body,
      link.text,
      correction,
      contact,
      "We hope to have your support again.",
      pgSignOffText(copy, team),
    ]),
  });
}

export async function sendUndergradReviewingGuidelinesEmail(options: {
  to: string;
  reviewerName: string;
  copy: CompetitionEmailCopy;
  paperCount: number;
  reviewFormUrl: string;
  deadline: string;
}) {
  const { copy } = options;
  const greet = greeting(options.reviewerName);
  const contact = ugContactSentence();
  const details = detailList([
    ["Number of papers", String(options.paperCount)],
    ["Review form", options.reviewFormUrl],
    ["Deadline", options.deadline],
    ["Decision", "Accept / Minor Revision / Major Revision / Reject"],
  ]);
  const form = uploadLink(options.reviewFormUrl, "Review form");
  const points = [
    "Assess the abstract, problem, literature, objectives, methodology, results, discussion, conclusion, organisation, figures and references",
    "Maximum 8 pages, following the official template",
    "Give constructive comments and keep manuscripts confidential",
  ];
  await sendMail({
    to: options.to,
    educationLevel: "UNDERGRADUATE",
    subject: `${copy.name}: Reviewing Guidelines (Undergraduate)`,
    html: joinHtml([
      PG_INTRO_HTML,
      greet.html,
      "<p>Below are the instructions for reviewing your assigned full papers.</p>",
      details.html,
      form.html,
      `<ul>${points.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      "<p>Thank you.</p>",
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      greet.text,
      "Below are the instructions for reviewing your assigned full papers.",
      details.text,
      form.text,
      points.map((line) => `- ${line}`).join("\n"),
      contact,
      "Thank you.",
      pgSignOffText(copy),
    ]),
  });
}

export async function sendUndergradParticipantCertificateEmail(options: {
  to: string;
  name: string;
  copy: CompetitionEmailCopy;
  projectTitle: string;
  certificate: string;
  specialAward: string;
  certificateUrl: string;
  correctionBy: string;
}) {
  const { copy } = options;
  const greet = greeting(options.name);
  const contact = ugContactSentence();
  const details = detailList([
    ["Project Title", options.projectTitle],
    ["Certificate", options.certificate],
    ["Special award", options.specialAward || "None"],
  ]);
  const link = uploadLink(options.certificateUrl, "Download your certificate");
  const correction = `Please report any errors in names or titles by ${options.correctionBy}.`;
  await sendMail({
    to: options.to,
    educationLevel: "UNDERGRADUATE",
    subject: `${copy.name}: Your Certificate (Undergraduate)`,
    html: joinHtml([
      PG_INTRO_HTML,
      greet.html,
      `<p>Congratulations, and thank you for being part of ${escapeHtml(copy.name)}. Your certificate is ready.</p>`,
      details.html,
      link.html,
      `<p>${escapeHtml(correction)}</p>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      "<p>Congratulations once again!</p>",
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      greet.text,
      `Congratulations, and thank you for being part of ${copy.name}. Your certificate is ready.`,
      details.text,
      link.text,
      correction,
      contact,
      "Congratulations once again!",
      pgSignOffText(copy),
    ]),
  });
}

export async function sendUndergradPrizePaymentEmail(options: {
  to: string;
  winnerName: string;
  copy: CompetitionEmailCopy;
  projectTitle: string;
  awardName: string;
  prize: string;
  formUrl: string;
  formDue: string;
}) {
  const { copy } = options;
  const greet = greeting(options.winnerName);
  const contact = ugContactSentence();
  const details = detailList([
    ["Project Title", options.projectTitle],
    ["Award", options.awardName],
    ["Prize", options.prize],
  ]);
  const form = `Please submit your payment details via ${options.formUrl} by ${options.formDue}.`;
  const paidTo = "The prize will be paid to the team leader.";
  await sendMail({
    to: options.to,
    educationLevel: "UNDERGRADUATE",
    subject: `${copy.name}: Prize Payment for ${options.awardName}`,
    html: joinHtml([
      PG_INTRO_HTML,
      greet.html,
      `<p>Congratulations! Your entry has won an award in ${escapeHtml(copy.name)}.</p>`,
      details.html,
      `<p>${escapeHtml(paidTo)}</p>`,
      `<p>${escapeHtml(form)} <a href="${escapeHtml(options.formUrl)}">${escapeHtml(options.formUrl)}</a></p>`,
      contact ? `<p>${escapeHtml(contact)}</p>` : "",
      "<p>Well done!</p>",
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      greet.text,
      `Congratulations! Your entry has won an award in ${copy.name}.`,
      details.text,
      paidTo,
      form,
      contact,
      "Well done!",
      pgSignOffText(copy),
    ]),
  });
}

export async function sendUndergradOrganisingCommitteeCertificateEmail(options: {
  to: string;
  name: string;
  copy: CompetitionEmailCopy;
  role: string;
  certificateUrl: string;
  correctionBy: string;
}) {
  const { copy } = options;
  const greet = greeting(options.name);
  const details = detailList([["Committee role", options.role]]);
  const link = uploadLink(options.certificateUrl, "Certificate");
  const correction = `Please report any corrections by ${options.correctionBy}.`;
  await sendMail({
    to: options.to,
    educationLevel: "UNDERGRADUATE",
    subject: `${copy.name}: Organising Committee Certificate`,
    html: joinHtml([
      PG_INTRO_HTML,
      greet.html,
      `<p>Thank you for your commitment as a member of the ${escapeHtml(copy.name)} organising committee.</p>`,
      details.html,
      link.html,
      `<p>${escapeHtml(correction)}</p>`,
      "<p>Thank you.</p>",
      pgSignOffHtml(copy),
    ]),
    text: joinText([
      PG_INTRO_TEXT,
      greet.text,
      `Thank you for your commitment as a member of the ${copy.name} organising committee.`,
      details.text,
      link.text,
      correction,
      "Thank you.",
      pgSignOffText(copy),
    ]),
  });
}
