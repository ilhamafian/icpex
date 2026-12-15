import type { Metadata } from "next";
import Link from "next/link";

import { ContentPage } from "@/components/marketing/blocks";
import { LiquidGlass } from "@/components/ui/liquid-glass";

const GLASS_SHADOW =
  "shadow-[0_10px_40px_rgb(0_0_0/0.18),inset_0_1px_0_rgb(255_255_255/0.45)]";

export const metadata: Metadata = {
  title: "Organising Committee",
  description: "I-CRIVE 2027 organising committee.",
};

type Team = {
  name: string;
  lead?: string;
  members: string[];
};

type Section = {
  role: string;
  people: string[];
  teams?: Team[];
};

const COMMITTEE: Section[] = [
  {
    role: "Chairman",
    people: ["Professor Ts. Dr Nizam Husen"],
  },
  {
    role: "Vice Chairman",
    people: ["Dr Shafiza Shariff", "Associate Professor Ts. Dr. Bazilah A. Talip"],
  },
  {
    role: "Advisors",
    people: ["Dr Nurashikin Saaludin", "Associate Professor Ts. Dr Amna Saad", "Professor Ts. Dr. Megat Farez Azril"],
  },
  {
    role: "Project Manager",
    people: ["Dr. Norhaidah Abu Haris", "Dr. Hannan Sofian"],
  },
  {
    role: "Co-Project Managers",
    people: [
      "Dr Aabid Ahmad Mir",
      "Norhatta Mohd",
      "Ts Inurina Ibrahim",
      "Shahrizad Mohd Sharifuddin",
      "Amalia@Amelia Mukhlas",
    ],
  },
  {
    role: "Committee Members",
    people: [],
    teams: [
      {
        name: "Secretariat",
        members: [
          "Ts. Shahidatul Arfah Baharudin",
          "Noor Suzieany M.Radzali",
          "Fatin Nursyafiqah Norsham",
          "Sharifah Salmah Abdullah",
        ],
      },
      {
        name: "Digital Media",
        members: ["Kamarulzaman Ithnain", "Ts. Mohd Khairi Azhari", "Ahmad Fahmi Mohamad"],
      },
      {
        name: "Publicity & Sponsorship",
        members: [
          "Aruna Azariah Rajendram",
          "Ts Nurdatillah Hasim",
          "Associate Professor Dr. Wardatul Aisyah",
          "Ts. Sayed Aziz Sayed Hussin",
        ],
      },
      {
        name: "Treasurer & Finance",
        members: ["Ts. Rohaya Abu Hassan", "Nurhadiana Nurulmatin", "Siska Sari Sukiman"],
      },
      {
        name: "Website Management",
        members: [
          "Muhammad Hafiz Damian Bin Abdul Qawwiy",
          "Muhammad Al-Ameen Bin Mohd Fadzil",
        ],
      },
      {
        name: "Multimedia, Protocol & Closing Ceremony",
        members: [
          "Ts. Jessifa Joanna Mohd Supian",
          "Ts. Norhaiza Ya Abdullah",
          "Ts. Zuriani Ab Ghani",
          "Norariffudin bin Abd Rahman",
          "Muhammad Danish Ghaazy Bin Jumadi",
        ],
      },
      {
        name: "Registration, Judging, Evaluation & Awards (UG)",
        members: [
          "Ts. Sri Banu Munisamy",
          "Ts. Dr Azaliza Binti Zainal",
          "Mardiana Mahari",
          "Dhia Aniq Akmal Hamran",
          "Azmi Bin Ahmad",
          "Ts. Diyana Binti Ab Kadir",
          "Azrai Bin Abdul Aziz",
          "Suraya Binti Mohktaza Zain",
          "Hilmi Bin Mohd Salleh",
          "Ts. Mohd Hanif Faiq Bin Mohd Hashim",
          "Mohamad Zaky Bin Hairuddin",
          "Wan Muhammad Amir Bin Wan Isa",
          "Ts. Nor Azlina Binti Ali",
        ],
      },
      {
        name: "Registration, Judging, Evaluation & Awards (PG)",
        members: [
          "Ts. Dr Masyarah Zulhaida Masmuzidin",
          "Dr. Nur Syahela Hussien",
          "Dr. Roziyani Rawi",
          "Ts. Dr Alia Amira Abd Rahman",
        ],
      },
      {
        name: "Publication",
        members: ["Ts. Norsuhaili Binti Seid", "Shadil Akimi Bin Zainal Abidin", "Ts. Faridah Binti Yahya"],
      },
    ],
  },
];

function MemberList({ members }: { members: string[] }) {
  if (members.length === 0) return null;
  if (members.length === 1) {
    return <span className="break-words">{members[0]}</span>;
  }
  return (
    <ol className="list-decimal space-y-1 pl-5 break-words">
      {members.map((member) => (
        <li key={member}>{member}</li>
      ))}
    </ol>
  );
}

export default function CommitteePage() {
  return (
    <ContentPage eyebrow="About" title="Organising Committee">
      <p className="max-w-3xl text-base leading-relaxed text-white/85 sm:text-lg">
        I-CRIVE 2027 organising committee.
      </p>
      <div className="mt-10 overflow-x-auto rounded-3xl border border-white/15">
        <table className="w-full min-w-[36rem] table-fixed border-collapse text-left text-sm text-white/90">
          <caption className="sr-only">I-CRIVE 2027 organising committee</caption>
          <colgroup>
            <col className="w-[22%]" />
            <col className="w-[38%]" />
            <col className="w-[40%]" />
          </colgroup>
          <thead>
            <tr className="border-b border-white/15 text-xs tracking-[0.14em] text-[#e8b84a] uppercase">
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="px-4 py-3 font-semibold">Name</th>
              <th className="px-4 py-3 font-semibold">Team</th>
            </tr>
          </thead>
          <tbody>
            {COMMITTEE.map((section) =>
              section.teams ? (
                section.teams.map((team, index) => (
                  <tr key={`${section.role}-${team.name}`} className="border-b border-white/10 align-top">
                    <th className="px-4 py-4 font-semibold break-words text-white" scope="row">
                      {index === 0 ? section.role : ""}
                    </th>
                    <td className="px-4 py-4 break-words">
                      {team.lead ? (
                        <span className="break-words">{team.lead}</span>
                      ) : index === 0 ? (
                        <MemberList members={section.people} />
                      ) : null}
                    </td>
                    <td className="px-4 py-4 break-words">
                      <p className="font-semibold text-white">{team.name}</p>
                      <div className="mt-2">
                        <MemberList members={team.members} />
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr key={section.role} className="border-b border-white/10 align-top">
                  <th className="px-4 py-4 font-semibold break-words text-white" scope="row">
                    {section.role}
                  </th>
                  <td className="px-4 py-4 break-words">
                    <MemberList members={section.people} />
                  </td>
                  <td className="px-4 py-4" />
                </tr>
              )
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-10 flex flex-col items-center gap-3 text-xs text-white/70 sm:flex-row sm:justify-between">
        <p>Developed by Lofy</p>
        <Link href="/portal/login" className="inline-flex rounded-full">
          <LiquidGlass
            tint={0.2}
            className={`${GLASS_SHADOW} text-white transition-transform duration-200 hover:scale-[1.03] active:scale-[0.97] motion-reduce:transition-none motion-reduce:hover:scale-100`}
            contentClassName="flex items-center justify-center px-4 py-1.5 text-xs font-semibold tracking-wide [text-shadow:0_1px_2px_rgb(0_0_0/0.25)]"
          >
            Login
          </LiquidGlass>
        </Link>
      </div>
    </ContentPage>
  );
}
