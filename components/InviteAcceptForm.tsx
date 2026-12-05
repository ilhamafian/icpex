"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { AuthFormLayout } from "@/components/AuthFormLayout";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  EDUCATION_LEVEL_LABELS,
  type EducationLevel,
} from "@/schemas/educationLevel";
import type { UserRole } from "@/schemas/userRole";
import { USER_ROLE_LABELS } from "@/schemas/userRole";
import {
  COUNTRIES,
  MALAYSIA,
  MALAYSIA_INSTITUTION_TYPES,
  MALAYSIA_UNIVERSITIES,
  type MalaysiaInstitutionType,
} from "@/utils/institutions";
import { isScoringRole } from "@/utils/judgeTypes";

const selectClassName =
  "h-9 w-full rounded-3xl border border-transparent bg-input/50 px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50";

const CATEGORY_TRACKS: EducationLevel[] = ["UNDERGRADUATE", "POSTGRADUATE"];

function CategoryChoices({
  categories,
  categoryIds,
  onChange,
}: {
  categories: InviteCategory[];
  categoryIds: string[];
  onChange: (ids: string[]) => void;
}) {
  const tracks = CATEGORY_TRACKS.filter((level) =>
    categories.some((category) => category.education_level === level)
  );

  function toggle(id: string, checked: boolean) {
    onChange(
      checked ? [...categoryIds, id] : categoryIds.filter((current) => current !== id)
    );
  }

  return (
    <div className="flex max-h-48 flex-col gap-3 overflow-y-auto rounded-lg border border-black/10 p-3 dark:border-white/15">
      {tracks.map((level) => (
        <div key={level} className="flex flex-col gap-2">
          {tracks.length > 1 ? (
            <p className="text-xs font-medium text-muted-foreground">
              {EDUCATION_LEVEL_LABELS[level]}
            </p>
          ) : null}
          {categories
            .filter((category) => category.education_level === level)
            .map((category) => {
              const inputId = `invite-category-${category.id}`;
              return (
                <div key={category.id} className="flex items-start gap-2">
                  <Checkbox
                    id={inputId}
                    checked={categoryIds.includes(category.id)}
                    onCheckedChange={(checked) =>
                      toggle(category.id, checked === true)
                    }
                  />
                  <Label htmlFor={inputId} className="font-normal">
                    {category.name}
                  </Label>
                </div>
              );
            })}
        </div>
      ))}
    </div>
  );
}

export type InviteCategory = {
  id: string;
  name: string;
  education_level: EducationLevel;
};

type InviteAcceptFormProps = {
  token: string;
  email: string;
  name?: string;
  /** Appointed applicants already submitted a profile. They only choose a password. */
  passwordOnly?: boolean;
  roles: UserRole[];
  categories: InviteCategory[];
};

type Step = "account" | "profile";

export function InviteAcceptForm({
  token,
  email,
  name: initialName = "",
  passwordOnly = false,
  roles,
  categories,
}: InviteAcceptFormProps) {
  const router = useRouter();
  const needsProfile =
    !passwordOnly && roles.some((role) => isScoringRole(role));
  const [step, setStep] = useState<Step>("account");
  const [name, setName] = useState(initialName);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [country, setCountry] = useState("");
  const [institutionType, setInstitutionType] = useState<
    MalaysiaInstitutionType | ""
  >("");
  const [institutionName, setInstitutionName] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const isMalaysia = country === MALAYSIA;
  const roleLabel = roles.map((role) => USER_ROLE_LABELS[role] ?? role).join(", ");

  function changeCountry(next: string) {
    setCountry(next);
    setInstitutionType("");
    setInstitutionName("");
  }

  function validateAccount() {
    if (!passwordOnly && !name.trim()) return "Name is required.";
    if (password.length < 8) return "Password must be at least 8 characters.";
    if (password !== confirm) return "Passwords do not match.";
    return null;
  }

  function validateProfile() {
    if (!(COUNTRIES as readonly string[]).includes(country)) {
      return "Select a country.";
    }
    if (isMalaysia && !institutionType) return "Select an institution type.";
    if (!institutionName.trim()) {
      return isMalaysia
        ? "Select your university."
        : "Enter your university.";
    }
    if (
      isMalaysia &&
      institutionType &&
      !MALAYSIA_UNIVERSITIES[institutionType].includes(institutionName)
    ) {
      return "Select your university from the list.";
    }
    const id = nationalId.trim();
    if (id.length < 4) return "Enter a national ID or passport number.";
    if (id.length > 32) return "National ID/Passport Number is too long.";
    if (categories.length === 0) {
      return "No categories are available yet. Ask an administrator to add categories before you accept this invitation.";
    }
    if (categoryIds.length === 0) return "Select at least one category.";
    return null;
  }

  async function activate() {
    setPending(true);
    try {
      const res = await fetch("/api/invite/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          password,
          name: name.trim(),
          ...(needsProfile
            ? {
                judge_profile: {
                  institution: {
                    name: institutionName.trim(),
                    country,
                  },
                  national_id: nationalId.trim(),
                  category_ids: categoryIds,
                },
              }
            : {}),
        }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        setError(
          typeof data?.error === "string"
            ? data.error
            : "Could not activate your account."
        );
        return;
      }

      router.push("/portal/login");
    } catch {
      setError("Could not activate your account.");
    } finally {
      setPending(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (step === "account") {
      const accountError = validateAccount();
      if (accountError) {
        setError(accountError);
        return;
      }
      if (needsProfile) {
        setStep("profile");
        return;
      }
      await activate();
      return;
    }

    const profileError = validateProfile();
    if (profileError) {
      setError(profileError);
      return;
    }
    await activate();
  }

  return (
    <AuthFormLayout
      title={
        passwordOnly
          ? "Choose a password"
          : step === "account"
            ? "Accept invitation"
            : "Judging profile"
      }
      subtitle={
        passwordOnly
          ? "Your appointment is confirmed. Create a password to sign in."
          : step === "account"
            ? "Verify your email and create a password to activate your account."
            : "Tell us where you work and which projects you can evaluate."
      }
      footer="ICPEX"
      wide={step === "profile"}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {step === "account" ? (
          <>
            <div className="rounded-lg border border-black/10 px-3 py-2 text-sm dark:border-white/15">
              <p>
                <span className="text-muted-foreground">Email</span>
                <br />
                <span className="font-medium">{email}</span>
              </p>
              <p className="mt-2">
                <span className="text-muted-foreground">Role</span>
                <br />
                <span className="font-medium">{roleLabel}</span>
              </p>
            </div>

            {passwordOnly ? null : (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="invite-name">Name</Label>
                <Input
                  id="invite-name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="invite-password">Password</Label>
              <Input
                id="invite-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="invite-confirm">Confirm password</Label>
              <Input
                id="invite-confirm"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </div>
          </>
        ) : (
          <>
            <p className="text-sm">
              <span className="text-muted-foreground">Email</span>
              <br />
              <span className="font-medium">{email}</span>
            </p>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="invite-country">Country</Label>
              <select
                id="invite-country"
                value={country}
                onChange={(e) => changeCountry(e.target.value)}
                className={selectClassName}
                required
              >
                <option value="" disabled>
                  Select a country
                </option>
                {COUNTRIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            {isMalaysia ? (
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="invite-institution-type">Institution type</Label>
                <select
                  id="invite-institution-type"
                  value={institutionType}
                  onChange={(e) => {
                    setInstitutionType(
                      e.target.value as MalaysiaInstitutionType | ""
                    );
                    setInstitutionName("");
                  }}
                  className={selectClassName}
                  required
                >
                  <option value="" disabled>
                    Select an institution type
                  </option>
                  {MALAYSIA_INSTITUTION_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="invite-university">University</Label>
              {isMalaysia ? (
                <select
                  id="invite-university"
                  value={institutionName}
                  onChange={(e) => setInstitutionName(e.target.value)}
                  className={selectClassName}
                  required
                  disabled={!institutionType}
                >
                  <option value="" disabled>
                    {institutionType
                      ? "Select a university"
                      : "Select an institution type first"}
                  </option>
                  {institutionType
                    ? MALAYSIA_UNIVERSITIES[institutionType].map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))
                    : null}
                </select>
              ) : (
                <Input
                  id="invite-university"
                  type="text"
                  autoComplete="organization"
                  required
                  value={institutionName}
                  onChange={(e) => setInstitutionName(e.target.value)}
                  placeholder={
                    country
                      ? "Full official university name"
                      : "Select a country first"
                  }
                  disabled={!country}
                />
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="invite-national-id">National ID/Passport Number</Label>
              <Input
                id="invite-national-id"
                type="text"
                autoComplete="off"
                required
                minLength={4}
                maxLength={32}
                value={nationalId}
                onChange={(e) => setNationalId(e.target.value)}
              />
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-medium">
                Categories you can evaluate
              </legend>
              {categories.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No categories are available yet. Ask an administrator to add
                  categories before you accept this invitation.
                </p>
              ) : (
                <CategoryChoices
                  categories={categories}
                  categoryIds={categoryIds}
                  onChange={setCategoryIds}
                />
              )}
            </fieldset>
          </>
        )}

        {error ? (
          <p className="text-sm text-red-600 dark:text-red-400" role="alert">
            {error}
          </p>
        ) : null}

        <div className="mt-2 flex flex-col gap-2">
          {step === "profile" ? (
            <Button
              type="button"
              variant="outline"
              className="h-11 w-full"
              disabled={pending}
              onClick={() => {
                setError(null);
                setStep("account");
              }}
            >
              Back
            </Button>
          ) : null}
          <Button type="submit" disabled={pending} className="h-11 w-full">
            {pending
              ? "Creating account…"
              : passwordOnly
                ? "Create password"
                : step === "account" && needsProfile
                  ? "Continue"
                  : "Verify email & create password"}
          </Button>
        </div>
      </form>
    </AuthFormLayout>
  );
}
