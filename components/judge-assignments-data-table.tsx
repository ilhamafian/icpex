"use client";

import * as React from "react";
import {
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconChevronsLeft,
  IconChevronsRight,
  IconArrowsSort,
  IconDownload,
  IconFilter,
  IconSearch,
  IconUserPlus,
} from "@tabler/icons-react";
import { SquareArrowOutUpRight } from "lucide-react";
import {
  columnVisibilityFeature,
  createColumnHelper,
  createPaginatedRowModel,
  createSortedRowModel,
  FlexRender,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnVisibilityState,
  type SortingState,
} from "@tanstack/react-table";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  COMPETITION_ELIGIBILITY_LABELS,
  type EducationLevel,
} from "@/schemas/educationLevel";
import type { JudgeAssignmentStatus } from "@/schemas/judgeAssignmentsSchema";
import type { ScoringAudience } from "@/schemas/scoringAudience";
import { ScoringAudienceSwitch } from "@/components/ScoringAudienceSwitch";
import type { PaymentStatus } from "@/schemas/paymentSchema";
import type { SerializedUser } from "@/types/user";
import { PAYMENT_STATUS_LABELS } from "@/utils/paymentStatusLabel";
import { judgeProfileBlockReason } from "@/utils/judgeEligibility";
import {
  documentUrlForColumn,
  type AssignmentDocumentColumn,
  type AssignmentRegistrationOption,
} from "@/utils/assignmentOptions";
import { leaderScoringDeadlineMessage } from "@/utils/competitionDates";
import type { SerializedJudgeAssignment } from "@/utils/serializeJudgeAssignment";

export type JudgeAssignmentRow = {
  registration: AssignmentRegistrationOption;
  assignments: SerializedJudgeAssignment[];
};

const features = tableFeatures({
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSortingFeature,
  paginatedRowModel: createPaginatedRowModel(),
  sortedRowModel: createSortedRowModel(),
});

const columnHelper = createColumnHelper<typeof features, JudgeAssignmentRow>();

function assignmentStatusVariant(
  status: JudgeAssignmentStatus
): "default" | "secondary" | "outline" | "destructive" {
  switch (status) {
    case "ACCEPTED":
      return "default";
    case "REJECTED":
      return "destructive";
    default:
      return "outline";
  }
}

type JudgingProgress = "UNASSIGNED" | "TO_SCORE" | "IN_PROGRESS" | "SCORED";
type PaymentFilter = PaymentStatus | "NONE";
type AssignmentFilter = "ASSIGNED" | "UNASSIGNED";

const JUDGING_PROGRESS: JudgingProgress[] = [
  "UNASSIGNED",
  "TO_SCORE",
  "IN_PROGRESS",
  "SCORED",
];

const JUDGING_PROGRESS_LABELS: Record<JudgingProgress, string> = {
  UNASSIGNED: "UNASSIGNED",
  TO_SCORE: "TO SCORE",
  IN_PROGRESS: "IN PROGRESS",
  SCORED: "SCORED",
};

function judgingProgress(
  assignments: SerializedJudgeAssignment[]
): JudgingProgress {
  const active = assignments.filter((item) => item.status !== "REJECTED");
  if (active.length === 0) return "UNASSIGNED";
  const scored = active.filter((item) => item.submitted_at).length;
  if (scored === 0) return "TO_SCORE";
  if (scored === active.length) return "SCORED";
  return "IN_PROGRESS";
}

const PAYMENT_FILTERS: { value: PaymentFilter; label: string }[] = [
  { value: "REVIEW", label: PAYMENT_STATUS_LABELS.REVIEW },
  { value: "AWAITING", label: PAYMENT_STATUS_LABELS.AWAITING },
  { value: "PENDING", label: PAYMENT_STATUS_LABELS.PENDING },
  { value: "PAID", label: PAYMENT_STATUS_LABELS.PAID },
  { value: "FAILED", label: PAYMENT_STATUS_LABELS.FAILED },
  { value: "NONE", label: "No payment" },
];

const ASSIGNMENT_FILTERS: { value: AssignmentFilter; label: string }[] = [
  { value: "ASSIGNED", label: "Has both" },
  { value: "UNASSIGNED", label: "Fewer than 2" },
];

/** Each project needs two judges, and each paper needs two reviewers. */
const REQUIRED_ASSIGNMENTS = 2;

function activeAssignments(assignments: SerializedJudgeAssignment[]) {
  return assignments
    .filter((item) => item.status !== "REJECTED")
    .sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? ""));
}

const SORT_OPTIONS = {
  newest: "Newest first",
  oldest: "Oldest first",
  registration: "Registration number",
  participant: "Participant (A–Z)",
  institution: "Institution (A–Z)",
  status: "Judging progress",
  payment: "Payment status",
  fewestJudges: "Fewest judges first",
} as const;

type SortOption = keyof typeof SORT_OPTIONS;

const PAYMENT_ORDER: Record<PaymentFilter, number> = {
  REVIEW: 0,
  AWAITING: 1,
  PENDING: 2,
  PAID: 3,
  FAILED: 4,
  NONE: 5,
};

function paymentFilterValue(row: JudgeAssignmentRow): PaymentFilter {
  return row.registration.payment_status ?? "NONE";
}

function compareRows(
  a: JudgeAssignmentRow,
  b: JudgeAssignmentRow,
  sortBy: SortOption
) {
  const ra = a.registration;
  const rb = b.registration;
  switch (sortBy) {
    case "newest":
      return (rb.created_at ?? "").localeCompare(ra.created_at ?? "");
    case "oldest":
      return (ra.created_at ?? "").localeCompare(rb.created_at ?? "");
    case "registration":
      return ra.registration_number.localeCompare(rb.registration_number, undefined, {
        numeric: true,
      });
    case "participant":
      return ra.participant_name.localeCompare(rb.participant_name);
    case "institution":
      return ra.institution_name.localeCompare(rb.institution_name);
    case "status":
      return (
        JUDGING_PROGRESS.indexOf(judgingProgress(a.assignments)) -
        JUDGING_PROGRESS.indexOf(judgingProgress(b.assignments))
      );
    case "payment":
      return PAYMENT_ORDER[paymentFilterValue(a)] - PAYMENT_ORDER[paymentFilterValue(b)];
    case "fewestJudges":
      return (
        activeAssignments(a.assignments).length -
        activeAssignments(b.assignments).length
      );
  }
}

function toggleIn<T>(set: Set<T>, value: T, on: boolean) {
  const next = new Set(set);
  if (on) next.add(value);
  else next.delete(value);
  return next;
}

const DOCUMENTS_ZIP_URL = "/api/registration-documents";
const DOCUMENT_BADGE_CLASS = "justify-center gap-1 px-1.5";

function documentStatusBadge({
  url,
  label,
}: {
  url: string | null;
  label: string;
}) {
  if (url) {
    return (
      <Badge variant="default" className={DOCUMENT_BADGE_CLASS} asChild>
        <a href={url} target="_blank" rel="noreferrer">
          <SquareArrowOutUpRight />
          UPLOADED
          <span className="sr-only"> Open {label}</span>
        </a>
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className={DOCUMENT_BADGE_CLASS}>
      NONE
    </Badge>
  );
}

function isFullPaperColumn(column: AssignmentDocumentColumn) {
  return (
    column.key.includes("full paper") || column.key.includes("fullpaper")
  );
}

function isVideoColumn(column: AssignmentDocumentColumn) {
  return column.inputType === "LINK" || column.key.includes("video");
}

function isSlideColumn(column: AssignmentDocumentColumn) {
  return (
    column.key.includes("ppt") ||
    column.key.includes("slide") ||
    column.key.includes("5mt") ||
    column.key.includes("presentation")
  );
}

/** Document columns this leader needs, using the competition's upload names. */
function leaderDocumentColumns(
  audience: ScoringAudience,
  track: EducationLevel | null,
  columns: AssignmentDocumentColumn[]
) {
  const video = columns.find(isVideoColumn) ?? null;
  const slides = columns.find(isSlideColumn) ?? null;
  const fullPaper = columns.find(isFullPaperColumn) ?? null;
  if (audience === "PAPER_REVIEWER") return [fullPaper];
  if (track === "POSTGRADUATE") return [slides];
  if (track === "UNDERGRADUATE") return [video];
  return [video, slides];
}

export function judgeName(judge: SerializedUser | undefined, fallback: string) {
  if (!judge) return fallback;
  return judge.name || judge.email;
}

const JUDGE_STATUS_LABELS: Record<SerializedUser["status"], string> = {
  ACTIVE: "Active",
  INVITED: "Invited",
  PENDING_APPROVAL: "Pending approval",
  DISABLED: "Disabled",
};

function JudgeProfilePreview({
  judge,
  categoryNameById,
}: {
  judge: SerializedUser;
  categoryNameById: Map<string, string>;
}) {
  const profile = judge.judge_profile;
  const categoryLabels = profile
    ? profile.category_ids
        .map((id) => categoryNameById.get(id))
        .filter((name): name is string => Boolean(name))
    : [];

  return (
    <div className="flex flex-col gap-3">
      <div className="min-w-0">
        <p className="truncate font-medium">{judgeName(judge, judge.email)}</p>
        {judge.name ? (
          <p className="text-muted-foreground truncate text-xs">{judge.email}</p>
        ) : null}
        {judge.status !== "ACTIVE" ? (
          <p className="text-muted-foreground text-xs">
            {JUDGE_STATUS_LABELS[judge.status]}
          </p>
        ) : null}
      </div>
      {profile ? (
        <dl className="grid gap-2.5">
          <div className="grid gap-0.5">
            <dt className="text-muted-foreground text-xs">University</dt>
            <dd>{profile.institution.name}</dd>
            <dd className="text-muted-foreground text-xs">
              {profile.institution.country}
            </dd>
          </div>
          <div className="grid gap-0.5">
            <dt className="text-muted-foreground text-xs">Can judge</dt>
            <dd>{COMPETITION_ELIGIBILITY_LABELS[profile.education_eligibility]}</dd>
          </div>
          <div className="grid gap-0.5">
            <dt className="text-muted-foreground text-xs">Categories</dt>
            <dd>{categoryLabels.length > 0 ? categoryLabels.join(", ") : "—"}</dd>
          </div>
        </dl>
      ) : (
        <p className="text-muted-foreground text-sm">No judge profile yet.</p>
      )}
    </div>
  );
}

type JudgeAssignmentsDataTableProps = {
  data: JudgeAssignmentRow[];
  judges: SerializedUser[];
  audience: ScoringAudience;
  showAudienceSwitch: boolean;
  onAudienceChange: (audience: ScoringAudience) => void;
  categories: { id: string; name: string }[];
  /** Judges are offered only for roles held in this competition. */
  competitionId: string | null;
  documentColumns: AssignmentDocumentColumn[];
  /** Track this leader manages. Null covers both streams. */
  educationLevel?: EducationLevel | null;
  judgingDueDate?: string | null;
  busyKey?: string | null;
  reminding?: boolean;
  onRemindUnscored?: () => void;
  onToggleJudge: (
    row: JudgeAssignmentRow,
    judge: SerializedUser,
    assign: boolean
  ) => void;
};

export function assignmentKey(registrationNumber: string, judgeId: string) {
  return `${registrationNumber}:${judgeId}`;
}

export function JudgeAssignmentsDataTable({
  data,
  judges,
  audience,
  showAudienceSwitch,
  onAudienceChange,
  categories: categoryCatalog,
  competitionId,
  documentColumns,
  educationLevel = null,
  judgingDueDate = null,
  busyKey,
  reminding = false,
  onRemindUnscored,
  onToggleJudge,
}: JudgeAssignmentsDataTableProps) {
  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<Set<JudgingProgress>>(
    () => new Set()
  );
  const [paymentFilter, setPaymentFilter] = React.useState<Set<PaymentFilter>>(
    () => new Set()
  );
  const [assignmentFilter, setAssignmentFilter] = React.useState<
    Set<AssignmentFilter>
  >(() => new Set());
  const [categoryFilter, setCategoryFilter] = React.useState<Set<string>>(
    () => new Set()
  );
  const [sortBy, setSortBy] = React.useState<SortOption>("newest");
  const [columnVisibility, setColumnVisibility] =
    React.useState<ColumnVisibilityState>({});
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: 10,
  });

  const judgesById = React.useMemo(
    () => new Map(judges.map((judge) => [judge._id, judge])),
    [judges]
  );

  const categoryNameById = React.useMemo(() => {
    const byId = new Map<string, string>();
    for (const row of data) {
      if (row.registration.category_id && row.registration.category_name) {
        byId.set(row.registration.category_id, row.registration.category_name);
      }
    }
    for (const category of categoryCatalog) {
      byId.set(category.id, category.name);
    }
    return byId;
  }, [categoryCatalog, data]);

  const categories = React.useMemo(() => {
    const byId = new Map<string, string>();
    for (const row of data) {
      const id =
        row.registration.category_id || row.registration.category_name;
      if (!id) continue;
      if (!byId.has(id)) {
        byId.set(id, row.registration.category_name || "Uncategorized");
      }
    }
    return [...byId.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [data]);

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    return data
      .filter((row) => {
        const { registration, assignments } = row;
        if (
          statusFilter.size &&
          !statusFilter.has(judgingProgress(assignments))
        ) {
          return false;
        }
        if (paymentFilter.size && !paymentFilter.has(paymentFilterValue(row))) {
          return false;
        }
        if (
          assignmentFilter.size &&
          !assignmentFilter.has(
            activeAssignments(assignments).length >= REQUIRED_ASSIGNMENTS
              ? "ASSIGNED"
              : "UNASSIGNED"
          )
        ) {
          return false;
        }
        if (categoryFilter.size) {
          const categoryId =
            registration.category_id || registration.category_name;
          if (!categoryFilter.has(categoryId)) return false;
        }
        if (!needle) return true;
        return [
          registration.registration_number,
          registration.project_title,
          registration.project_abstract,
          registration.participant_name,
          registration.institution_name,
          registration.category_name,
          ...assignments.map((item) =>
            judgeName(judgesById.get(item.judge_id), item.judge_id)
          ),
        ].some((value) => value.toLowerCase().includes(needle));
      })
      .sort((a, b) => compareRows(a, b, sortBy));
  }, [
    data,
    query,
    judgesById,
    statusFilter,
    paymentFilter,
    assignmentFilter,
    categoryFilter,
    sortBy,
  ]);

  const activeFilterCount =
    statusFilter.size +
    paymentFilter.size +
    assignmentFilter.size +
    categoryFilter.size;

  const paper = audience === "PAPER_REVIEWER";
  const peopleLabel = paper ? "Reviewers" : "Judges";
  const assignLabel = paper ? "Assign reviewers" : "Assign judges";

  const showTitle = !paper;
  const documentSlots = leaderDocumentColumns(
    audience,
    educationLevel,
    documentColumns
  );
  const slotLabel = paper ? "Reviewer" : "Judge";

  const columns = React.useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor((row) => row.registration.registration_number, {
          id: "registration",
          header: "Registration",
          enableHiding: false,
          cell: ({ row }) => (
            <span className="font-medium whitespace-nowrap">
              {row.original.registration.registration_number}
            </span>
          ),
        }),
        ...(showTitle
          ? [
              columnHelper.accessor((row) => row.registration.project_title, {
                id: "title",
                header: "Title",
                cell: ({ row }) => (
                  <span
                    className="block max-w-64 truncate"
                    title={row.original.registration.project_title}
                  >
                    {row.original.registration.project_title}
                  </span>
                ),
              }),
            ]
          : []),
        ...(!paper
          ? [
              columnHelper.accessor(
                (row) => row.registration.category_name,
                {
                  id: "category",
                  header: "Category",
                  cell: ({ row }) => (
                    <span
                      className="block max-w-40 truncate text-sm"
                      title={row.original.registration.category_name}
                    >
                      {row.original.registration.category_name || "—"}
                    </span>
                  ),
                }
              ),
            ]
          : []),
        columnHelper.accessor((row) => row.registration.project_abstract, {
          id: "abstract",
          header: "Abstract",
          cell: ({ row }) => (
            <p
              className="line-clamp-2 max-w-64 text-sm"
              title={row.original.registration.project_abstract}
            >
              {row.original.registration.project_abstract}
            </p>
          ),
        }),
        ...documentSlots.map((column, index) =>
          columnHelper.display({
            id: column ? `document:${column.key}` : `document-missing:${index}`,
            header: () => (
              <div className="w-full text-center">
                {column?.name ?? (paper ? "Full paper" : "Document")}
              </div>
            ),
            cell: ({ row }) => (
              <div className="flex justify-center">
                {column ? (
                  documentStatusBadge({
                    url: documentUrlForColumn(
                      row.original.registration.documents,
                      column
                    ),
                    label: `${column.name} for ${row.original.registration.registration_number}`,
                  })
                ) : (
                  <span className="text-muted-foreground text-sm">—</span>
                )}
              </div>
            ),
          })
        ),
        ...(paper
          ? [
              columnHelper.accessor(
                (row) => row.registration.category_name,
                {
                  id: "category",
                  header: "Category",
                  cell: ({ row }) => (
                    <span
                      className="block max-w-40 truncate text-sm"
                      title={row.original.registration.category_name}
                    >
                      {row.original.registration.category_name || "—"}
                    </span>
                  ),
                }
              ),
            ]
          : []),
        columnHelper.accessor(
          (row) => activeAssignments(row.assignments).length,
          {
          id: "assigned to",
          header: "Assigned to",
          enableHiding: false,
          cell: ({ row }) => {
            const { registration, assignments } = row.original;
            const filled = activeAssignments(assignments);
            const slotCount = Math.max(REQUIRED_ASSIGNMENTS, filled.length);
            const declined = assignments.filter(
              (item) => item.status === "REJECTED"
            );
            return (
              <div className="flex min-w-52 flex-col gap-1">
                {Array.from({ length: slotCount }, (_, index) => {
                  const item = filled[index];
                  return (
                    <div
                      key={item?._id ?? `empty-${index}`}
                      className="flex items-center gap-2"
                    >
                      <span className="w-20 shrink-0 text-xs text-muted-foreground">
                        {slotLabel} {index + 1}
                      </span>
                      {item ? (
                        <Badge
                          variant={assignmentStatusVariant(item.status)}
                          className="max-w-40 truncate px-1.5"
                          title={item.status}
                        >
                          {judgeName(
                            judgesById.get(item.judge_id),
                            item.judge_id
                          )}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="px-1.5">
                          Not assigned
                        </Badge>
                      )}
                    </div>
                  );
                })}
                {declined.length > 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Declined:{" "}
                    {declined
                      .map((item) =>
                        judgeName(judgesById.get(item.judge_id), item.judge_id)
                      )
                      .join(", ")}
                  </p>
                ) : null}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-muted-foreground h-7 px-2"
                    >
                      <IconUserPlus />
                      {filled.length < REQUIRED_ASSIGNMENTS ? "Assign" : null}
                      <span className="sr-only">
                        {assignLabel} to {registration.registration_number}
                      </span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-72">
                    <DropdownMenuLabel>{peopleLabel}</DropdownMenuLabel>
                    {(() => {
                      const assignedIds = new Set(
                        assignments.map((item) => item.judge_id)
                      );
                      const options = judges.filter(
                        (judge) =>
                          judge.status === "ACTIVE" ||
                          assignedIds.has(judge._id)
                      );
                      if (options.length === 0) {
                        return (
                          <p className="text-muted-foreground px-3 pb-2 text-sm">
                            {paper ? "No reviewers" : "No judges"}
                          </p>
                        );
                      }
                      return options.map((judge) => {
                        const key = assignmentKey(
                          registration.registration_number,
                          judge._id
                        );
                        const assigned = assignedIds.has(judge._id);
                        const reason = assigned
                          ? null
                          : judgeProfileBlockReason(judge.judge_profile, {
                              category_id: registration.category_id,
                              education_level: registration.education_level,
                              institution_key: registration.institution_key,
                              institution_name: registration.institution_name,
                            });
                        return (
                          <HoverCard
                            key={key}
                            openDelay={300}
                            closeDelay={0}
                          >
                            <HoverCardTrigger asChild>
                              <DropdownMenuCheckboxItem
                                checked={assigned}
                                disabled={busyKey === key || reason !== null}
                                className="data-disabled:pointer-events-auto"
                                onSelect={(event) => event.preventDefault()}
                                onCheckedChange={(checked) => {
                                  if (reason) return;
                                  onToggleJudge(
                                    row.original,
                                    judge,
                                    checked === true
                                  );
                                }}
                              >
                                <div className="flex min-w-0 flex-col">
                                  <span className="truncate">
                                    {judgeName(judge, judge._id)}
                                  </span>
                                  {reason ? (
                                    <span className="text-muted-foreground text-xs font-normal">
                                      {reason}
                                    </span>
                                  ) : judge.name ? (
                                    <span className="text-muted-foreground truncate text-xs font-normal">
                                      {judge.email}
                                    </span>
                                  ) : null}
                                </div>
                              </DropdownMenuCheckboxItem>
                            </HoverCardTrigger>
                            <HoverCardContent
                              side="left"
                              align="start"
                              className="w-72"
                              onPointerDownOutside={(event) =>
                                event.preventDefault()
                              }
                            >
                              <JudgeProfilePreview
                                judge={judge}
                                categoryNameById={categoryNameById}
                              />
                            </HoverCardContent>
                          </HoverCard>
                        );
                      });
                    })()}
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            );
          },
        }),
      ]),
    [
      assignLabel,
      busyKey,
      categoryNameById,
      documentSlots,
      judges,
      judgesById,
      onToggleJudge,
      paper,
      peopleLabel,
      showTitle,
      slotLabel,
    ]
  );

  const table = useTable({
    features,
    data: filtered,
    columns,
    state: {
      sorting,
      columnVisibility,
      pagination,
    },
    getRowId: (row) => row.registration.registration_number,
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
  });

  const unassignedCount = data.filter(
    (row) => activeAssignments(row.assignments).length < REQUIRED_ASSIGNMENTS
  ).length;

  return (
    <div className="flex w-full flex-col justify-start gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 lg:px-6">
        <div>
          <h2 className="text-lg font-medium">
            {paper ? "Reviewer Assignments" : "Judge Assignments"}
          </h2>
          {showAudienceSwitch ? (
            <div className="mt-2">
              <ScoringAudienceSwitch
                value={audience}
                onValueChange={onAudienceChange}
              />
            </div>
          ) : null}
          <p className="text-muted-foreground mt-2 text-sm">
            {paper
              ? "Choose which reviewers review each registration. They score every reviewer rubric for this track."
              : "Choose which judges review each registration. They score every rubric for this track."}
          </p>
          <p className="text-muted-foreground text-sm">
            {leaderScoringDeadlineMessage(judgingDueDate)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onRemindUnscored ? (
            <Button
              size="sm"
              variant="outline"
              onClick={onRemindUnscored}
              disabled={reminding || !competitionId}
            >
              {reminding
                ? "Sending…"
                : paper
                  ? "Remind unscored reviewers"
                  : "Remind unscored judges"}
            </Button>
          ) : null}
          <div className="relative">
            <IconSearch className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
            <Input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                table.setPageIndex(0);
              }}
              placeholder="Search registrations…"
              className="h-8 w-56 pl-8"
            />
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <IconFilter />
                Filter
                {activeFilterCount ? (
                  <Badge variant="secondary" className="px-1.5">
                    {activeFilterCount}
                  </Badge>
                ) : null}
                <IconChevronDown />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel>Category</DropdownMenuLabel>
              {categories.length === 0 ? (
                <p className="px-2 py-1.5 text-sm text-muted-foreground">
                  No categories
                </p>
              ) : (
                categories.map((category) => (
                  <DropdownMenuCheckboxItem
                    key={category.id}
                    checked={categoryFilter.has(category.id)}
                    onSelect={(event) => event.preventDefault()}
                    onCheckedChange={(checked) => {
                      setCategoryFilter((prev) =>
                        toggleIn(prev, category.id, checked === true)
                      );
                      table.setPageIndex(0);
                    }}
                  >
                    <span className="truncate">{category.name}</span>
                  </DropdownMenuCheckboxItem>
                ))
              )}
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Judging progress</DropdownMenuLabel>
              {JUDGING_PROGRESS.map((status) => (
                <DropdownMenuCheckboxItem
                  key={status}
                  checked={statusFilter.has(status)}
                  onSelect={(event) => event.preventDefault()}
                  onCheckedChange={(checked) => {
                    setStatusFilter((prev) =>
                      toggleIn(prev, status, checked === true)
                    );
                    table.setPageIndex(0);
                  }}
                >
                  {JUDGING_PROGRESS_LABELS[status]}
                </DropdownMenuCheckboxItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Payment</DropdownMenuLabel>
              {PAYMENT_FILTERS.map(({ value, label }) => (
                <DropdownMenuCheckboxItem
                  key={value}
                  checked={paymentFilter.has(value)}
                  onSelect={(event) => event.preventDefault()}
                  onCheckedChange={(checked) => {
                    setPaymentFilter((prev) => toggleIn(prev, value, checked === true));
                    table.setPageIndex(0);
                  }}
                >
                  {label}
                </DropdownMenuCheckboxItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuLabel>{peopleLabel}</DropdownMenuLabel>
              {ASSIGNMENT_FILTERS.map(({ value }) => (
                <DropdownMenuCheckboxItem
                  key={value}
                  checked={assignmentFilter.has(value)}
                  onSelect={(event) => event.preventDefault()}
                  onCheckedChange={(checked) => {
                    setAssignmentFilter((prev) =>
                      toggleIn(prev, value, checked === true)
                    );
                    table.setPageIndex(0);
                  }}
                >
                  {value === "ASSIGNED"
                    ? paper
                      ? "Has 2 reviewers"
                      : "Has 2 judges"
                    : paper
                      ? "Fewer than 2 reviewers"
                      : "Fewer than 2 judges"}
                </DropdownMenuCheckboxItem>
              ))}
              {activeFilterCount ? (
                <>
                  <DropdownMenuSeparator />
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start"
                    onClick={() => {
                      setStatusFilter(new Set());
                      setPaymentFilter(new Set());
                      setAssignmentFilter(new Set());
                      setCategoryFilter(new Set());
                      table.setPageIndex(0);
                    }}
                  >
                    Clear filters
                  </Button>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
          <Select
            value={sortBy}
            onValueChange={(value) => {
              setSortBy(value as SortOption);
              table.setPageIndex(0);
            }}
          >
            <SelectTrigger size="sm" className="w-52" aria-label="Sort by">
              <IconArrowsSort />
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {(Object.keys(SORT_OPTIONS) as SortOption[]).map((option) => (
                <SelectItem key={option} value={option}>
                  {option === "fewestJudges" && paper
                    ? "Fewest reviewers first"
                    : SORT_OPTIONS[option]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="relative flex flex-col gap-4 overflow-auto px-4 lg:px-6">
        <div className="overflow-hidden rounded-2xl border bg-card">
          <Table>
            <TableHeader className="bg-muted sticky top-0 z-10">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead key={header.id} colSpan={header.colSpan}>
                      {header.isPlaceholder ? null : (
                        <FlexRender header={header} />
                      )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow key={row.id}>
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id}>
                        <FlexRender cell={cell} />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="h-24 text-center"
                  >
                    {data.length === 0
                      ? "No registrations yet."
                      : "No registrations match your search or filters."}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-4">
          <div className="flex flex-1 items-center gap-3">
            {data.length > 0 ? (
              <Button variant="outline" size="sm" asChild>
                <a href={DOCUMENTS_ZIP_URL} download>
                  <IconDownload />
                  Download all documents
                </a>
              </Button>
            ) : null}
            <span className="text-muted-foreground hidden text-sm lg:inline">
              {data.length} registration{data.length === 1 ? "" : "s"} ·{" "}
              {unassignedCount} without 2 {paper ? "reviewers" : "judges"}
            </span>
          </div>
          <div className="flex w-full items-center gap-8 lg:w-fit">
            <div className="hidden items-center gap-2 lg:flex">
              <Label
                htmlFor="assignments-rows-per-page"
                className="text-sm font-medium"
              >
                Rows per page
              </Label>
              <Select
                value={`${table.state.pagination.pageSize}`}
                onValueChange={(value) => {
                  table.setPageSize(Number(value));
                }}
              >
                <SelectTrigger
                  size="sm"
                  className="w-20"
                  id="assignments-rows-per-page"
                >
                  <SelectValue placeholder={table.state.pagination.pageSize} />
                </SelectTrigger>
                <SelectContent side="top">
                  {[10, 20, 30, 40, 50].map((pageSize) => (
                    <SelectItem key={pageSize} value={`${pageSize}`}>
                      {pageSize}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex w-fit items-center justify-center text-sm font-medium">
              Page {table.state.pagination.pageIndex + 1} of{" "}
              {Math.max(table.getPageCount(), 1)}
            </div>
            <div className="ml-auto flex items-center gap-2 lg:ml-0">
              <Button
                variant="outline"
                className="hidden size-8 lg:flex"
                size="icon"
                onClick={() => table.setPageIndex(0)}
                disabled={!table.getCanPreviousPage()}
              >
                <span className="sr-only">Go to first page</span>
                <IconChevronsLeft />
              </Button>
              <Button
                variant="outline"
                className="size-8"
                size="icon"
                onClick={() => table.previousPage()}
                disabled={!table.getCanPreviousPage()}
              >
                <span className="sr-only">Go to previous page</span>
                <IconChevronLeft />
              </Button>
              <Button
                variant="outline"
                className="size-8"
                size="icon"
                onClick={() => table.nextPage()}
                disabled={!table.getCanNextPage()}
              >
                <span className="sr-only">Go to next page</span>
                <IconChevronRight />
              </Button>
              <Button
                variant="outline"
                className="hidden size-8 lg:flex"
                size="icon"
                onClick={() =>
                  table.setPageIndex(table.getPageCount() - 1)
                }
                disabled={!table.getCanNextPage()}
              >
                <span className="sr-only">Go to last page</span>
                <IconChevronsRight />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
