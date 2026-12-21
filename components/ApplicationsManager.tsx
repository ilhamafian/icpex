"use client";

import { useMemo, useState } from "react";
import {
  IconBan,
  IconCircleCheck,
  IconDownload,
  IconEye,
  IconSearch,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { ApplicationDetails } from "@/components/UsersManager";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { COMPETITION_ELIGIBILITY_LABELS } from "@/schemas/educationLevel";
import type { UserStatus } from "@/schemas/userSchema";
import type { SerializedUser } from "@/types/user";
import { exportJudgeApplications } from "@/utils/exportJudgeApplications";

type StatusFilter = "PENDING_APPROVAL" | "ALL";

const STATUS_LABELS: Record<UserStatus, string> = {
  PENDING_APPROVAL: "Pending approval",
  INVITED: "Approved",
  ACTIVE: "Approved",
  DISABLED: "Rejected",
};

function statusVariant(status: UserStatus): "default" | "secondary" | "outline" {
  if (status === "PENDING_APPROVAL") return "secondary";
  if (status === "DISABLED") return "outline";
  return "default";
}

function formatDate(iso?: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

async function readError(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: unknown };
    return typeof data.error === "string" ? data.error : "Something went wrong.";
  } catch {
    return "Something went wrong.";
  }
}

/**
 * Judge / reviewer applications for the audience a leader looks after. The
 * list is already scoped on the server; leaders can only view, approve, or
 * reject applications here.
 */
export function ApplicationsManager({
  initialUsers,
  categories,
  audienceLabel,
}: {
  initialUsers: SerializedUser[];
  categories: { id: string; name: string }[];
  /** "judge" or "reviewer" — used in headings and empty states. */
  audienceLabel: string;
}) {
  const [users, setUsers] = useState(initialUsers);
  const [filter, setFilter] = useState<StatusFilter>("PENDING_APPROVAL");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<SerializedUser | null>(null);
  const [rejectTarget, setRejectTarget] = useState<SerializedUser | null>(null);
  const [exporting, setExporting] = useState(false);

  const pendingCount = users.filter(
    (user) => user.status === "PENDING_APPROVAL"
  ).length;

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return users.filter((user) => {
      if (filter === "PENDING_APPROVAL" && user.status !== "PENDING_APPROVAL") {
        return false;
      }
      if (!needle) return true;
      return (
        user.email.toLowerCase().includes(needle) ||
        (user.name ?? "").toLowerCase().includes(needle) ||
        (user.judge_profile?.institution.name ?? "")
          .toLowerCase()
          .includes(needle)
      );
    });
  }, [users, filter, query]);

  async function decide(user: SerializedUser, action: "approve" | "reject") {
    setBusyId(user._id);
    try {
      const res = await fetch(`/api/users/${user._id}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        toast.error(await readError(res));
        return;
      }
      const data = (await res.json()) as { user: SerializedUser };
      setUsers((prev) =>
        prev.map((item) => (item._id === data.user._id ? data.user : item))
      );
      setReviewTarget((current) =>
        current?._id === data.user._id ? null : current
      );
      toast.success(
        action === "approve"
          ? `Appointed ${user.email}. An email is on its way.`
          : `Rejected ${user.email}.`
      );
    } catch {
      toast.error(
        action === "approve"
          ? "Failed to approve the application."
          : "Failed to reject the application."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleExport() {
    setExporting(true);
    try {
      const count = await exportJudgeApplications(visible, categories);
      if (count === 0) toast.error("No applications to export.");
      else toast.success(`Exported ${count} application${count === 1 ? "" : "s"}.`);
    } catch {
      toast.error("Failed to export the Excel file.");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 px-4 lg:px-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-xs">
          <IconSearch className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email or organisation"
            className="pl-8"
            aria-label="Search applications"
          />
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant={filter === "PENDING_APPROVAL" ? "default" : "outline"}
            onClick={() => setFilter("PENDING_APPROVAL")}
          >
            Pending ({pendingCount})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={filter === "ALL" ? "default" : "outline"}
            onClick={() => setFilter("ALL")}
          >
            All ({users.length})
          </Button>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="ml-auto"
          onClick={handleExport}
          disabled={exporting || visible.length === 0}
          title="Download the applications shown in the list as Excel"
        >
          <IconDownload />
          {exporting ? "Exporting…" : "Download applications"}
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Applicant</TableHead>
              <TableHead>Organisation</TableHead>
              <TableHead>Track</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Applied</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="h-24 text-center text-muted-foreground"
                >
                  {filter === "PENDING_APPROVAL"
                    ? `No ${audienceLabel} applications are waiting for approval.`
                    : `No ${audienceLabel} applications found.`}
                </TableCell>
              </TableRow>
            ) : (
              visible.map((user) => {
                const isBusy = busyId === user._id;
                const pending = user.status === "PENDING_APPROVAL";
                const eligibility = user.judge_profile?.education_eligibility;
                return (
                  <TableRow key={user._id}>
                    <TableCell>
                      <div className="font-medium">{user.name ?? "—"}</div>
                      <div className="text-muted-foreground text-xs">
                        {user.email}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-56 whitespace-normal">
                      {user.judge_profile?.institution.name ?? "—"}
                    </TableCell>
                    <TableCell>
                      {eligibility
                        ? COMPETITION_ELIGIBILITY_LABELS[eligibility]
                        : "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(user.status)}>
                        {STATUS_LABELS[user.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {formatDate(user.created_at)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => setReviewTarget(user)}
                        >
                          <IconEye />
                          View
                        </Button>
                        {pending ? (
                          <>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isBusy}
                              onClick={() => setRejectTarget(user)}
                            >
                              <IconBan />
                              Reject
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => void decide(user, "approve")}
                            >
                              <IconCircleCheck />
                              {isBusy ? "Working…" : "Approve"}
                            </Button>
                          </>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      <Sheet
        open={Boolean(reviewTarget)}
        onOpenChange={(open) => {
          if (!open) setReviewTarget(null);
        }}
      >
        <SheetContent className="flex flex-col overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Application</SheetTitle>
          </SheetHeader>
          {reviewTarget?.judge_application ? (
            <ApplicationDetails user={reviewTarget} categories={categories} />
          ) : null}
          {reviewTarget?.status === "PENDING_APPROVAL" ? (
            <SheetFooter>
              <Button
                type="button"
                variant="outline"
                disabled={busyId === reviewTarget._id}
                onClick={() => setRejectTarget(reviewTarget)}
              >
                Reject
              </Button>
              <Button
                type="button"
                disabled={busyId === reviewTarget._id}
                onClick={() => void decide(reviewTarget, "approve")}
              >
                {busyId === reviewTarget._id ? "Working…" : "Approve and email"}
              </Button>
            </SheetFooter>
          ) : null}
        </SheetContent>
      </Sheet>

      <AlertDialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reject application?</AlertDialogTitle>
            <AlertDialogDescription>
              {rejectTarget?.email} will not be appointed and will not receive
              another email. They cannot sign in.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (!rejectTarget) return;
                const target = rejectTarget;
                setRejectTarget(null);
                void decide(target, "reject");
              }}
            >
              Reject
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
