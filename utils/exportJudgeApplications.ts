import {
  COMPETITION_NAMES,
  type CompetitionEligibility,
} from "@/schemas/educationLevel";
import type { SerializedUser } from "@/types/user";

function trackLabel(eligibility: CompetitionEligibility | undefined) {
  switch (eligibility) {
    case "UNDERGRADUATE":
      return COMPETITION_NAMES.UNDERGRADUATE;
    case "POSTGRADUATE":
      return COMPETITION_NAMES.POSTGRADUATE;
    case "BOTH":
      return `${COMPETITION_NAMES.UNDERGRADUATE}; ${COMPETITION_NAMES.POSTGRADUATE}`;
    default:
      return "";
  }
}

/** Users who applied through the public judge / reviewer form. */
export function applicantsOnly(users: SerializedUser[]) {
  return users.filter((user) => user.judge_application);
}

/** Downloads judge / reviewer applications as an Excel file. Returns the row count. */
export async function exportJudgeApplications(
  users: SerializedUser[],
  categories: { id: string; name: string }[]
) {
  const applicants = applicantsOnly(users);
  if (applicants.length === 0) return 0;

  const { Workbook } = await import("exceljs");
  const workbook = new Workbook();
  const sheet = workbook.addWorksheet("Judge applications");

  const columns = [
    { header: "No.", width: 6 },
    { header: "Applying as", width: 14 },
    { header: "Title", width: 18 },
    { header: "Name", width: 28 },
    { header: "University / Organisation", width: 38 },
    { header: "Country", width: 18 },
    { header: "Track chosen", width: 44 },
    { header: "Categories", width: 40 },
    { header: "Field of expertise", width: 40 },
    { header: "Experience as judge", width: 60 },
    { header: "Email", width: 30 },
    { header: "Mobile", width: 18 },
    { header: "Status", width: 18 },
    { header: "CV file", width: 30 },
    { header: "Applied on", width: 16 },
  ];
  sheet.columns = columns;

  const categoryName = new Map(categories.map((item) => [item.id, item.name]));

  applicants.forEach((user, index) => {
    const application = user.judge_application!;
    const profile = user.judge_profile;
    const row = sheet.addRow([
      index + 1,
      application.kind === "JUDGE" ? "Judge" : "Reviewer",
      application.title,
      user.name ?? "",
      profile?.institution.name ?? "",
      profile?.institution.country ?? "",
      trackLabel(profile?.education_eligibility),
      (profile?.category_ids ?? [])
        .map((id) => categoryName.get(id) ?? id)
        .join("; "),
      application.field_of_expertise,
      application.jury_experience ?? "",
      user.email,
      application.phone,
      user.status.replace(/_/g, " ").toLowerCase(),
      application.cv_file_name,
      user.created_at ? user.created_at.slice(0, 10) : "",
    ]);
    row.alignment = { vertical: "top", wrapText: true };
  });

  const header = sheet.getRow(1);
  header.font = { bold: true };
  header.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFE5E7EB" },
    };
  });
  sheet.views = [{ state: "frozen", ySplit: 1 }];
  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: columns.length },
  };

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `judge-applications-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return applicants.length;
}
