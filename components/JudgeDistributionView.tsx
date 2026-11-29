"use client";

import * as React from "react";
import {
  IconChevronDown,
  IconLayoutColumns,
  IconSearch,
} from "@tabler/icons-react";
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
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { PortalTableFooter } from "@/components/portal-table-footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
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
import { useScoringAudience } from "@/components/ScoringAudienceSwitch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useIsMobile } from "@/hooks/use-mobile";
import { formatScore } from "@/utils/formatScore";
import type { JudgeDistributionRow } from "@/utils/judgeLeaderReports";

const features = tableFeatures({
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSortingFeature,
  paginatedRowModel: createPaginatedRowModel(),
  sortedRowModel: createSortedRowModel(),
});

type DistributionLine = {
  id: string;
  judge: JudgeDistributionRow;
  category_name: string;
  project_title: string;
  /** Present once the judge has submitted a score. */
  marks: number | null;
  complete: boolean;
};

const columnHelper = createColumnHelper<typeof features, DistributionLine>();

function assignmentLines(rows: JudgeDistributionRow[]): DistributionLine[] {
  const lines: DistributionLine[] = [];
  for (const judge of rows) {
    for (const participant of judge.participants) {
      if (participant.status === "REJECTED") continue;
      const complete = participant.submitted;
      lines.push({
        id: `${judge.judge_id}:${participant.registration_number}`,
        judge,
        category_name: participant.category_name,
        project_title: participant.project_title,
        marks: complete ? participant.total_score : null,
        complete,
      });
    }
  }
  return lines;
}

const chartConfig = {
  participants: {
    label: "Participants",
    color: "var(--primary)",
  },
} satisfies ChartConfig;

type View = "all" | "complete" | "incomplete";

const VIEWS: {
  value: View;
  label: string;
  match: (line: DistributionLine) => boolean;
}[] = [
  { value: "all", label: "All", match: () => true },
  {
    value: "complete",
    label: "Complete",
    match: (line) => line.complete,
  },
  {
    value: "incomplete",
    label: "Incomplete",
    match: (line) => !line.complete,
  },
];

function mean(values: number[]) {
  if (values.length === 0) return null;
  return (
    Math.round(
      (values.reduce((sum, value) => sum + value, 0) / values.length) * 100
    ) / 100
  );
}

function DistributionSummary({
  rows,
  unassignedParticipants,
}: {
  rows: JudgeDistributionRow[];
  unassignedParticipants: number;
}) {
  const paper = useScoringAudience() === "PAPER_REVIEWER";
  const withParticipants = rows.filter(
    (row) => row.participant_count > 0
  ).length;
  const average = mean(rows.map((row) => row.participant_count));
  const busiest = rows.reduce(
    (max, row) => Math.max(max, row.participant_count),
    0
  );
  const busiestNames = rows
    .filter((row) => row.participant_count === busiest && busiest > 0)
    .map((row) => row.name);

  return (
    <div className="grid grid-cols-1 gap-4 px-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:px-6 @xl/main:grid-cols-2 @5xl/main:grid-cols-4 dark:*:data-[slot=card]:bg-card">
      <Card className="@container/card">
        <CardHeader>
          <CardDescription>{paper ? "Reviewers" : "Judges"}</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {rows.length.toLocaleString()}
          </CardTitle>
        </CardHeader>
        <CardFooter className="text-sm text-muted-foreground">
          {withParticipants.toLocaleString()} with at least one participant
        </CardFooter>
      </Card>
      <Card className="@container/card">
        <CardHeader>
          <CardDescription>Unassigned participants</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {unassignedParticipants.toLocaleString()}
          </CardTitle>
        </CardHeader>
        <CardFooter className="text-sm text-muted-foreground">
          {paper ? "No active reviewer yet" : "No active judge yet"}
        </CardFooter>
      </Card>
      <Card className="@container/card">
        <CardHeader>
          <CardDescription>Average load</CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {average === null ? "—" : formatScore(average)}
          </CardTitle>
        </CardHeader>
        <CardFooter className="text-sm text-muted-foreground">
          {paper
            ? "Participants per reviewer, including zeros"
            : "Participants per judge, including zeros"}
        </CardFooter>
      </Card>
      <Card className="@container/card">
        <CardHeader>
          <CardDescription>
            {paper ? "Busiest reviewer" : "Busiest judge"}
          </CardDescription>
          <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
            {busiest.toLocaleString()}
          </CardTitle>
        </CardHeader>
        <CardFooter className="text-sm text-muted-foreground">
          <span className="line-clamp-2">
            {busiestNames.length
              ? busiestNames.join(", ")
              : "No participants assigned"}
          </span>
        </CardFooter>
      </Card>
    </div>
  );
}

function JudgeAxisTick({
  x = 0,
  y = 0,
  payload,
}: {
  x?: string | number;
  y?: string | number;
  payload?: { value?: unknown };
}) {
  const full = String(payload?.value ?? "");
  const text = full.length > 22 ? `${full.slice(0, 21)}…` : full;
  return (
    <text
      x={x}
      y={y}
      dy={4}
      textAnchor="end"
      className="fill-muted-foreground"
      fontSize={12}
    >
      <title>{full}</title>
      {text}
    </text>
  );
}

function chartLabel(row: JudgeDistributionRow, nameCounts: Map<string, number>) {
  if ((nameCounts.get(row.name) ?? 0) > 1 && row.email) {
    return `${row.name} (${row.email})`;
  }
  return row.name;
}

function DistributionChart({ rows }: { rows: JudgeDistributionRow[] }) {
  const nameCounts = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of rows) {
      counts.set(row.name, (counts.get(row.name) ?? 0) + 1);
    }
    return counts;
  }, [rows]);

  const plotted = React.useMemo(
    () =>
      [...rows]
        .sort(
          (a, b) =>
            b.participant_count - a.participant_count ||
            a.name.localeCompare(b.name)
        )
        .map((row) => ({
          judge: chartLabel(row, nameCounts),
          participants: row.participant_count,
        })),
    [rows, nameCounts]
  );

  const paper = useScoringAudience() === "PAPER_REVIEWER";
  if (rows.length === 0) return null;

  return (
    <Card className="mx-4 lg:mx-6">
      <CardHeader>
        <CardTitle>
          {paper ? "Participants per reviewer" : "Participants per judge"}
        </CardTitle>
        <CardDescription>
          {paper
            ? "Each bar is the number of participants assigned to that reviewer. Declined assignments are left out."
            : "Each bar is the number of participants assigned to that judge. Declined assignments are left out."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="max-h-[480px] overflow-y-auto">
          <ChartContainer
            config={chartConfig}
            className="aspect-auto w-full"
            style={{ height: Math.max(220, plotted.length * 36) }}
          >
            <BarChart
              accessibilityLayer
              data={plotted}
              layout="vertical"
              margin={{ left: 0, right: 16, top: 0, bottom: 0 }}
            >
              <CartesianGrid horizontal={false} />
              <YAxis
                dataKey="judge"
                type="category"
                width={168}
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                interval={0}
                tick={JudgeAxisTick}
              />
              <XAxis
                dataKey="participants"
                type="number"
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
              />
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent indicator="dot" />}
              />
              <Bar
                dataKey="participants"
                fill="var(--color-participants)"
                radius={4}
                barSize={16}
              />
            </BarChart>
          </ChartContainer>
        </div>
      </CardContent>
    </Card>
  );
}

function JudgeDrawer({ item }: { item: JudgeDistributionRow }) {
  const isMobile = useIsMobile();
  const paper = useScoringAudience() === "PAPER_REVIEWER";
  const active = item.participants.filter(
    (participant) => participant.status !== "REJECTED"
  );
  const declined = item.participants.filter(
    (participant) => participant.status === "REJECTED"
  );

  return (
    <Drawer direction={isMobile ? "bottom" : "right"}>
      <DrawerTrigger asChild>
        <Button
          variant="link"
          className="h-auto w-fit max-w-64 flex-col items-start gap-0.5 px-0 text-left text-foreground"
        >
          <span className="truncate">{item.name}</span>
          <span className="w-full truncate text-xs font-normal text-muted-foreground">
            {item.email || "No email"}
          </span>
        </Button>
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader className="gap-1">
          <DrawerTitle>{item.name}</DrawerTitle>
          <DrawerDescription>
            {`${item.participant_count} participant${
              item.participant_count === 1 ? "" : "s"
            }${
              item.declined_count > 0
                ? ` · ${item.declined_count} declined`
                : ""
            }`}
          </DrawerDescription>
        </DrawerHeader>
        <div className="flex flex-col gap-4 overflow-y-auto px-4 text-sm">
          {item.institution ? (
            <p className="text-muted-foreground">{item.institution}</p>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <Count label="Scored" value={item.scored_count} />
            <Count label="Awaiting" value={item.awaiting_count} />
          </div>
          {active.length === 0 ? (
            <p className="text-muted-foreground">
              {paper
                ? "No participants are assigned to this reviewer."
                : "No participants are assigned to this judge."}
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {active.map((participant) => (
                <ParticipantLine
                  key={participant.registration_number}
                  participant={participant}
                />
              ))}
            </ul>
          )}
          {declined.length > 0 ? (
            <div className="flex flex-col gap-3">
              <span className="text-xs text-muted-foreground">Declined</span>
              <ul className="flex flex-col gap-3">
                {declined.map((participant) => (
                  <ParticipantLine
                    key={participant.registration_number}
                    participant={participant}
                  />
                ))}
              </ul>
            </div>
          ) : null}
        </div>
        <DrawerFooter>
          <DrawerClose asChild>
            <Button variant="outline">Done</Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
}

function ParticipantLine({
  participant,
}: {
  participant: JudgeDistributionRow["participants"][number];
}) {
  return (
    <li className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 flex-col">
        <span className="font-medium">{participant.registration_number}</span>
        <span className="truncate">{participant.participant_name}</span>
        <span className="truncate text-xs text-muted-foreground">
          {participant.project_title || "Untitled project"}
        </span>
      </div>
      <span className="shrink-0 tabular-nums">
        {participant.status === "REJECTED"
          ? "Declined"
          : participant.submitted
            ? formatScore(participant.total_score)
            : "Not scored"}
      </span>
    </li>
  );
}

function createColumns(nameHeader: string) {
  return columnHelper.columns([
    columnHelper.accessor((line) => line.judge.name, {
      id: "judge",
      header: nameHeader,
      enableHiding: false,
      cell: ({ row }) => <JudgeDrawer item={row.original.judge} />,
    }),
    columnHelper.accessor((line) => line.judge.institution, {
      id: "institution",
      header: "Institution",
      cell: ({ row }) => (
        <span
          className="block max-w-48 truncate text-sm"
          title={row.original.judge.institution}
        >
          {row.original.judge.institution || "—"}
        </span>
      ),
    }),
    columnHelper.accessor("category_name", {
      id: "category",
      header: "Category",
      cell: ({ row }) => (
        <span
          className="block max-w-40 truncate"
          title={row.original.category_name}
        >
          {row.original.category_name || "—"}
        </span>
      ),
    }),
    columnHelper.accessor("project_title", {
      id: "title",
      header: "Project title",
      cell: ({ row }) => (
        <span
          className="block max-w-64 truncate"
          title={row.original.project_title}
        >
          {row.original.project_title || "Untitled project"}
        </span>
      ),
    }),
    columnHelper.accessor((line) => line.marks ?? -1, {
      id: "marks",
      header: "Marks score",
      cell: ({ row }) => (
        <span className="tabular-nums">
          {row.original.marks === null ? "—" : formatScore(row.original.marks)}
        </span>
      ),
    }),
    columnHelper.accessor((line) => (line.complete ? "Complete" : "Incomplete"), {
      id: "status",
      header: "Status",
      cell: ({ row }) =>
        row.original.complete ? (
          <Badge>Complete</Badge>
        ) : (
          <Badge variant="outline">Incomplete</Badge>
        ),
    }),
  ]);
}

export function JudgeDistributionView({
  competitionName,
  rows,
  unassignedParticipants,
}: {
  competitionName: string | null;
  rows: JudgeDistributionRow[];
  unassignedParticipants: number;
}) {
  const [view, setView] = React.useState<View>("all");
  const [query, setQuery] = React.useState("");
  const [columnVisibility, setColumnVisibility] =
    React.useState<ColumnVisibilityState>({});
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "judge", desc: false },
  ]);
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: 10,
  });

  const lines = React.useMemo(() => assignmentLines(rows), [rows]);

  const counts = React.useMemo(
    () =>
      Object.fromEntries(
        VIEWS.map((item) => [item.value, lines.filter(item.match).length])
      ) as Record<View, number>,
    [lines]
  );

  const filtered = React.useMemo(() => {
    const match = VIEWS.find((item) => item.value === view)!.match;
    const needle = query.trim().toLowerCase();
    return lines.filter(
      (line) =>
        match(line) &&
        (!needle ||
          [
            line.judge.name,
            line.judge.email,
            line.judge.institution,
            line.category_name,
            line.project_title,
          ].some((value) => value.toLowerCase().includes(needle)))
    );
  }, [lines, view, query]);

  const audience = useScoringAudience();
  const paper = audience === "PAPER_REVIEWER";
  const nameHeader = paper ? "Reviewer name" : "Judge name";
  const columns = React.useMemo(
    () => createColumns(nameHeader),
    [nameHeader]
  );

  const table = useTable({
    features,
    data: filtered,
    columns,
    state: { sorting, columnVisibility, pagination },
    getRowId: (row) => row.id,
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
  });

  function changeView(next: string) {
    setView(next as View);
    table.setPageIndex(0);
  }

  if (!competitionName) {
    return (
      <div className="px-4 lg:px-6">
        <p className="text-sm text-muted-foreground">
          Publish a competition to view {paper ? "reviewer" : "judge"}{" "}
          distribution.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <DistributionSummary
        rows={rows}
        unassignedParticipants={unassignedParticipants}
      />
      <DistributionChart rows={rows} />
      <Tabs
        value={view}
        onValueChange={changeView}
        className="w-full flex-col justify-start gap-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 lg:px-6">
          <Label htmlFor="distribution-view" className="sr-only">
            View
          </Label>
          <Select value={view} onValueChange={changeView}>
            <SelectTrigger
              className="flex w-fit @4xl/main:hidden"
              size="sm"
              id="distribution-view"
            >
              <SelectValue placeholder="Select a view" />
            </SelectTrigger>
            <SelectContent>
              {VIEWS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label} ({counts[item.value]})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <TabsList className="hidden **:data-[slot=badge]:size-5 **:data-[slot=badge]:rounded-full **:data-[slot=badge]:bg-muted-foreground/30 **:data-[slot=badge]:px-1 @4xl/main:flex">
            {VIEWS.map((item) => (
              <TabsTrigger key={item.value} value={item.value}>
                {item.label}
                {item.value !== "all" && counts[item.value] > 0 ? (
                  <Badge variant="secondary">{counts[item.value]}</Badge>
                ) : null}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="flex items-center gap-2">
            <div className="relative">
              <IconSearch className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  table.setPageIndex(0);
                }}
                placeholder="Search assignments"
                aria-label="Search assignments"
                className="h-8 w-48 pl-8 lg:w-64"
              />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <IconLayoutColumns />
                  <span className="hidden lg:inline">Customize Columns</span>
                  <span className="lg:hidden">Columns</span>
                  <IconChevronDown />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                {table
                  .getAllColumns()
                  .filter(
                    (column) =>
                      typeof column.accessorFn !== "undefined" &&
                      column.getCanHide()
                  )
                  .map((column) => (
                    <DropdownMenuCheckboxItem
                      key={column.id}
                      checked={column.getIsVisible()}
                      onCheckedChange={(value) =>
                        column.toggleVisibility(!!value)
                      }
                    >
                      {column.id === "judge"
                        ? nameHeader
                        : column.id === "institution"
                          ? "Institution"
                          : column.id === "category"
                            ? "Category"
                            : column.id === "title"
                              ? "Project title"
                              : column.id === "marks"
                                ? "Marks score"
                                : "Status"}
                    </DropdownMenuCheckboxItem>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <div className="relative flex flex-col gap-4 overflow-auto px-4 lg:px-6">
          <div className="overflow-hidden rounded-2xl border bg-card">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-muted">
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
                {table.getRowModel().rows.length ? (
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
                      {lines.length === 0
                        ? paper
                          ? "No reviewer assignments on this track yet."
                          : "No judge assignments on this track yet."
                        : "No assignments match this view."}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <PortalTableFooter
            id="distribution-rows-per-page"
            filteredCount={filtered.length}
            totalCount={lines.length}
            noun="assignment"
            pageIndex={table.state.pagination.pageIndex}
            pageSize={table.state.pagination.pageSize}
            pageCount={table.getPageCount()}
            canPrevious={table.getCanPreviousPage()}
            canNext={table.getCanNextPage()}
            onPageSize={(size) => table.setPageSize(size)}
            onFirst={() => table.setPageIndex(0)}
            onPrevious={() => table.previousPage()}
            onNext={() => table.nextPage()}
            onLast={() => table.setPageIndex(table.getPageCount() - 1)}
          />
        </div>
      </Tabs>
    </div>
  );
}
