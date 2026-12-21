import {
  IconChartBar,
  IconClipboardList,
  IconDashboard,
  IconFileCheck,
  IconListDetails,
  IconScale,
  IconMail,
  IconUserCheck,
  IconUsers,
  IconUsersGroup,
  type Icon,
} from "@tabler/icons-react";

import {
  ADMIN_ROLES,
  APPLICATION_LEADER_ROLES,
  FINANCE_ROLES,
  POSTGRADUATE_EMAIL_ROLES,
  UNDERGRADUATE_EMAIL_ROLES,
  SCORING_LEADER_ROLES,
  SCORING_ROLES,
  type UserRole,
} from "@/schemas/userRole";

export type PortalSection =
  | "dashboard"
  | "competitions-categories"
  | "judging-criteria"
  | "judge-assignments"
  | "participant-marks"
  | "judge-distribution"
  | "users"
  | "applications"
  | "registrations"
  | "postgraduate-emails"
  | "undergraduate-emails"
  | "my-assignments"
  | "account";

export type PortalNavItem = {
  title: string;
  url: string;
  icon: Icon;
  section: PortalSection;
  roles: UserRole[];
};

/** Single source of truth for portal sidebar + page titles. */
export const portalNavMain: PortalNavItem[] = [
  {
    title: "Dashboard",
    url: "/portal/dashboard",
    icon: IconDashboard,
    section: "dashboard",
    roles: ADMIN_ROLES,
  },
  {
    title: "Competitions & Categories",
    url: "/portal/competitions-categories",
    icon: IconListDetails,
    section: "competitions-categories",
    roles: ["SUPER_ADMIN"],
  },
  {
    title: "Judging Criteria",
    url: "/portal/judging-criteria",
    icon: IconScale,
    section: "judging-criteria",
    roles: SCORING_LEADER_ROLES,
  },
  {
    title: "Judge Assignments",
    url: "/portal/judge-assignments",
    icon: IconUserCheck,
    section: "judge-assignments",
    roles: SCORING_LEADER_ROLES,
  },
  {
    title: "Participant Marks",
    url: "/portal/participant-marks",
    icon: IconChartBar,
    section: "participant-marks",
    roles: SCORING_LEADER_ROLES,
  },
  {
    title: "Judge Distribution",
    url: "/portal/judge-distribution",
    icon: IconUsersGroup,
    section: "judge-distribution",
    roles: SCORING_LEADER_ROLES,
  },
  {
    title: "Users",
    url: "/portal/users",
    icon: IconUsers,
    section: "users",
    roles: ADMIN_ROLES,
  },
  {
    title: "Applications",
    url: "/portal/applications",
    icon: IconFileCheck,
    section: "applications",
    roles: APPLICATION_LEADER_ROLES,
  },
  {
    title: "Payments",
    url: "/portal/registrations",
    icon: IconClipboardList,
    section: "registrations",
    roles: FINANCE_ROLES,
  },
  {
    title: "Postgraduate emails",
    url: "/portal/postgraduate-emails",
    icon: IconMail,
    section: "postgraduate-emails",
    roles: POSTGRADUATE_EMAIL_ROLES,
  },
  {
    title: "Undergraduate emails",
    url: "/portal/undergraduate-emails",
    icon: IconMail,
    section: "undergraduate-emails",
    roles: UNDERGRADUATE_EMAIL_ROLES,
  },
  {
    title: "My Assignments",
    url: "/portal/my-assignments",
    icon: IconClipboardList,
    section: "my-assignments",
    roles: SCORING_ROLES,
  },
];

const reviewerLeaderTitles: Partial<Record<PortalSection, string>> = {
  "judging-criteria": "Review Criteria",
  "judge-assignments": "Reviewer Assignments",
  "participant-marks": "Review Marks",
  "judge-distribution": "Reviewer Distribution",
  applications: "Reviewer Applications",
};

const titleBySection: Record<PortalSection, string> = {
  dashboard: "Dashboard",
  "competitions-categories": "Competitions & Categories",
  "judging-criteria": "Judging Criteria",
  "judge-assignments": "Judge Assignments",
  "participant-marks": "Participant Marks",
  "judge-distribution": "Judge Distribution",
  users: "Users",
  applications: "Applications",
  registrations: "Payments",
  "postgraduate-emails": "Postgraduate emails",
  "undergraduate-emails": "Undergraduate emails",
  "my-assignments": "My Assignments",
  account: "Account",
};

export function getNavForRole(role: UserRole): PortalNavItem[] {
  return portalNavMain
    .filter((item) => item.roles.includes(role))
    .map((item) => {
      const title =
        role === "REVIEWER_LEADER" ? reviewerLeaderTitles[item.section] : undefined;
      return title ? { ...item, title } : item;
    });
}

export function getPortalSection(pathname: string): PortalSection {
  if (pathname.startsWith("/portal/account")) {
    return "account";
  }
  if (pathname.startsWith("/portal/competitions-categories")) {
    return "competitions-categories";
  }
  if (pathname.startsWith("/portal/judging-criteria")) {
    return "judging-criteria";
  }
  if (pathname.startsWith("/portal/judge-assignments")) {
    return "judge-assignments";
  }
  if (pathname.startsWith("/portal/participant-marks")) {
    return "participant-marks";
  }
  if (pathname.startsWith("/portal/judge-distribution")) {
    return "judge-distribution";
  }
  if (pathname.startsWith("/portal/users")) {
    return "users";
  }
  if (pathname.startsWith("/portal/applications")) {
    return "applications";
  }
  if (pathname.startsWith("/portal/registrations")) {
    return "registrations";
  }
  if (pathname.startsWith("/portal/postgraduate-emails")) {
    return "postgraduate-emails";
  }
  if (pathname.startsWith("/portal/undergraduate-emails")) {
    return "undergraduate-emails";
  }
  if (pathname.startsWith("/portal/my-assignments")) {
    return "my-assignments";
  }
  return "dashboard";
}

export function getPortalPageTitle(pathname: string, role?: UserRole): string {
  const section = getPortalSection(pathname);
  if (role === "REVIEWER_LEADER" && reviewerLeaderTitles[section]) {
    return reviewerLeaderTitles[section];
  }
  return titleBySection[section];
}

export function canAccessSection(
  role: UserRole,
  section: PortalSection
): boolean {
  const item = portalNavMain.find((nav) => nav.section === section);
  return item ? item.roles.includes(role) : false;
}
