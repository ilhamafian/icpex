"use client";

import { useState } from "react";
import { toast } from "sonner";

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
import { Button } from "@/components/ui/button";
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
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  roleToggleKey,
  UsersDataTable,
} from "@/components/users-data-table";
import type { CompetitionStatus } from "@/schemas/competitionSchema";
import type { UserRole } from "@/schemas/userSchema";
import { isGlobalRole, USER_ROLE_LABELS } from "@/schemas/userRole";
import type { SerializedUser } from "@/types/user";

export type UserCompetitionOption = {
  id: string;
  name: string;
  status: CompetitionStatus;
};

type InviteFormState = {
  email: string;
  role: UserRole;
  competitionId: string;
};

function emptyInviteForm(
  competitionId: string,
  roles: readonly UserRole[]
): InviteFormState {
  const role =
    roles.find((item) => !isGlobalRole(item)) ?? roles[0] ?? "POSTGRAD_SECRETARIAT";
  return { email: "", role, competitionId };
}

function competitionLabel(
  competition: UserCompetitionOption,
  currentCompetitionId: string | null
) {
  if (competition.id === currentCompetitionId) {
    return `${competition.name} (current)`;
  }
  return `${competition.name} · ${competition.status.toLowerCase()}`;
}

async function readError(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: unknown };
    if (typeof data.error === "string") return data.error;
    return "Something went wrong.";
  } catch {
    return "Something went wrong.";
  }
}

export function UsersManager({
  initialUsers,
  competitions,
  currentCompetitionId,
  assignableRoles,
  actorRole,
  categories,
}: {
  initialUsers: SerializedUser[];
  competitions: UserCompetitionOption[];
  currentCompetitionId: string | null;
  assignableRoles: UserRole[];
  actorRole: UserRole;
  categories: { id: string; name: string }[];
}) {
  const [users, setUsers] = useState(initialUsers);
  const [competitionId, setCompetitionId] = useState(
    currentCompetitionId ?? competitions[0]?.id ?? ""
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const [form, setForm] = useState<InviteFormState>(() =>
    emptyInviteForm(competitionId, assignableRoles)
  );
  const needsCompetition = !isGlobalRole(form.role);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SerializedUser | null>(
    null
  );
  const [reviewTarget, setReviewTarget] = useState<SerializedUser | null>(
    null
  );
  const [rejectTarget, setRejectTarget] = useState<SerializedUser | null>(
    null
  );

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.email.trim(),
          role: form.role,
          ...(needsCompetition ? { competition_id: form.competitionId } : {}),
        }),
      });

      if (!res.ok) {
        toast.error(await readError(res));
        return;
      }

      const data = (await res.json()) as {
        user: SerializedUser;
        roleAdded?: boolean;
      };
      setUsers((prev) => {
        if (data.roleAdded) {
          return prev.map((u) => (u._id === data.user._id ? data.user : u));
        }
        return [data.user, ...prev];
      });
      setSheetOpen(false);
      setForm(emptyInviteForm(competitionId, assignableRoles));
      toast.success(
        data.roleAdded
          ? `Added role to ${data.user.email}`
          : `Invite sent to ${data.user.email}`
      );
    } catch {
      toast.error("Failed to send invite.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleRole(
    user: SerializedUser,
    role: UserRole,
    assign: boolean
  ) {
    const key = roleToggleKey(user._id, role);
    setBusyKey(key);
    try {
      if (assign) {
        const needsCompetition = !isGlobalRole(role);
        if (needsCompetition && !competitionId) {
          toast.error("Select a competition before assigning this role.");
          return;
        }
        const res = await fetch("/api/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: user.email,
            role,
            ...(needsCompetition ? { competition_id: competitionId } : {}),
          }),
        });
        if (!res.ok) {
          toast.error(await readError(res));
          return;
        }
        const data = (await res.json()) as { user: SerializedUser };
        setUsers((prev) =>
          prev.map((item) => (item._id === data.user._id ? data.user : item))
        );
        toast.success(
          user.status === "INVITED"
            ? `Added ${USER_ROLE_LABELS[role]} and resent the invite to ${user.email}`
            : `Added ${USER_ROLE_LABELS[role]} to ${user.email}`
        );
        return;
      }

      const grantCompetitionId = isGlobalRole(role) ? undefined : competitionId;
      const res = await fetch(`/api/users/${user._id}/roles`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role,
          ...(grantCompetitionId ? { competition_id: grantCompetitionId } : {}),
        }),
      });
      if (!res.ok) {
        toast.error(await readError(res));
        return;
      }
      const data = (await res.json()) as { user: SerializedUser };
      setUsers((prev) =>
        prev.map((item) => (item._id === data.user._id ? data.user : item))
      );
      toast.success(`Removed ${USER_ROLE_LABELS[role]} from ${user.email}`);
    } catch {
      toast.error(assign ? "Failed to add role." : "Failed to remove role.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleResendInvite(user: SerializedUser) {
    setBusyId(user._id);
    try {
      const res = await fetch(`/api/users/${user._id}/resend-invite`, {
        method: "POST",
      });
      if (!res.ok) {
        toast.error(await readError(res));
        return;
      }
      const data = (await res.json()) as { user: SerializedUser };
      setUsers((prev) =>
        prev.map((u) => (u._id === data.user._id ? data.user : u))
      );
      toast.success(
        user.judge_application
          ? `Appointment email resent to ${user.email}`
          : `Invite resent to ${user.email}`
      );
    } catch {
      toast.error(
        user.judge_application
          ? "Failed to resend the appointment email."
          : "Failed to resend invite."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function decideApplication(
    user: SerializedUser,
    action: "approve" | "reject"
  ) {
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

  function handleDecideApplication(
    user: SerializedUser,
    action: "approve" | "reject"
  ) {
    if (action === "reject") {
      setRejectTarget(user);
      return;
    }
    void decideApplication(user, "approve");
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setBusyId(target._id);
    try {
      const res = await fetch(`/api/users/${target._id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast.error(await readError(res));
        return;
      }
      setUsers((prev) => prev.filter((u) => u._id !== target._id));
      toast.success(`Removed ${target.email}`);
    } catch {
      toast.error("Failed to delete user.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <UsersDataTable
        data={users}
        competitionId={competitionId || null}
        assignableRoles={assignableRoles}
        toolbar={
          competitions.length > 0 ? (
            <Select value={competitionId} onValueChange={setCompetitionId}>
              <SelectTrigger
                size="sm"
                className="w-56"
                aria-label="Show roles for competition"
              >
                <SelectValue placeholder="Select competition" />
              </SelectTrigger>
              <SelectContent>
                {competitions.map((competition) => (
                  <SelectItem key={competition.id} value={competition.id}>
                    {competitionLabel(competition, currentCompetitionId)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null
        }
        busyId={busyId}
        busyKey={busyKey}
        categories={categories}
        onAddUser={() => {
          setForm(emptyInviteForm(competitionId, assignableRoles));
          setSheetOpen(true);
        }}
        onToggleRole={handleToggleRole}
        onResendInvite={handleResendInvite}
        onDeleteUser={setDeleteTarget}
        actorRole={actorRole}
        onReviewApplication={setReviewTarget}
        onDecideApplication={handleDecideApplication}
      />

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent className="flex flex-col sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Add user</SheetTitle>
          </SheetHeader>
          <form
            id="invite-user-form"
            onSubmit={handleInvite}
            className="flex flex-1 flex-col gap-4 px-4"
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="invite-email">Email</Label>
              <Input
                id="invite-email"
                type="email"
                required
                autoComplete="email"
                value={form.email}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, email: e.target.value }))
                }
                placeholder="name@example.com"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="invite-role">Role</Label>
              <Select
                value={form.role}
                onValueChange={(value) =>
                  setForm((prev) => ({
                    ...prev,
                    role: value as UserRole,
                  }))
                }
              >
                <SelectTrigger id="invite-role" className="w-full">
                  <SelectValue placeholder="Select a role" />
                </SelectTrigger>
                <SelectContent>
                  {assignableRoles.map((role) => (
                    <SelectItem key={role} value={role}>
                      {USER_ROLE_LABELS[role]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {needsCompetition ? (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="invite-competition">Competition</Label>
                <Select
                  value={form.competitionId}
                  onValueChange={(value) =>
                    setForm((prev) => ({ ...prev, competitionId: value }))
                  }
                  disabled={competitions.length === 0}
                >
                  <SelectTrigger id="invite-competition" className="w-full">
                    <SelectValue
                      placeholder={
                        competitions.length === 0
                          ? "Create a competition first"
                          : "Select a competition"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {competitions.map((competition) => (
                      <SelectItem key={competition.id} value={competition.id}>
                        {competitionLabel(competition, currentCompetitionId)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            <p className="text-muted-foreground text-sm">
              {needsCompetition
                ? "Track roles apply to one competition only. When a newer competition is published, staff need to be assigned again."
                : "Super admins have access to every competition."}{" "}
              New users get an invite email; existing users just gain the role.
            </p>
          </form>
          <SheetFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSheetOpen(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="invite-user-form"
              disabled={
                submitting ||
                !form.email.trim() ||
                (needsCompetition && !form.competitionId)
              }
            >
              {submitting ? "Sending…" : "Send invite"}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete user?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes{" "}
              <span className="font-medium text-foreground">
                {deleteTarget?.email}
              </span>{" "}
              and any pending invitation.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmDelete}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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
            <ApplicationDetails
              user={reviewTarget}
              categories={categories}
            />
          ) : (
            <p className="px-4 text-sm text-muted-foreground">
              This user has no application on file.
            </p>
          )}
          <SheetFooter>
            <Button
              type="button"
              variant="outline"
              disabled={!reviewTarget || busyId === reviewTarget._id}
              onClick={() => {
                if (reviewTarget) setRejectTarget(reviewTarget);
              }}
            >
              Reject
            </Button>
            <Button
              type="button"
              disabled={!reviewTarget || busyId === reviewTarget._id}
              onClick={() => {
                if (reviewTarget) void decideApplication(reviewTarget, "approve");
              }}
            >
              {reviewTarget && busyId === reviewTarget._id
                ? "Working…"
                : "Approve and email"}
            </Button>
          </SheetFooter>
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
                void decideApplication(target, "reject");
              }}
            >
              Reject
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export function ApplicationDetails({
  user,
  categories,
}: {
  user: SerializedUser;
  categories: { id: string; name: string }[];
}) {
  const application = user.judge_application;
  if (!application) return null;
  const categoryNames =
    user.judge_profile?.category_ids.map(
      (id) => categories.find((category) => category.id === id)?.name ?? id
    ) ?? [];
  const rows: [string, string][] = [
    ["Name", `${application.title} ${user.name ?? ""}`.trim()],
    ["Email", user.email],
    ["Applying as", application.kind === "JUDGE" ? "Judge" : "Reviewer"],
    ["Role", user.roles.map((grant) => USER_ROLE_LABELS[grant.role]).join(", ")],
    ["Organisation", user.judge_profile?.institution.name ?? "—"],
    ["Country", user.judge_profile?.institution.country ?? "—"],
    ["Address", application.address],
    ["Postcode", application.postcode],
    ["Mobile", application.phone],
    ["Expertise", application.field_of_expertise],
  ];
  if (application.jury_experience) {
    rows.push(["Judging experience", application.jury_experience]);
  }
  if (categoryNames.length) {
    rows.push(["Categories", categoryNames.join(", ")]);
  }

  return (
    <dl className="flex flex-col gap-3 px-4 text-sm">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-medium whitespace-pre-wrap">{value}</dd>
        </div>
      ))}
      <div>
        <dt className="text-muted-foreground">CV</dt>
        <dd>
          <a
            href={`/api/users/${user._id}/cv`}
            target="_blank"
            rel="noreferrer"
            className="font-medium underline underline-offset-4"
          >
            {application.cv_file_name}
          </a>
        </dd>
      </div>
    </dl>
  );
}
