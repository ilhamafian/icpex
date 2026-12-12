import type { Metadata } from "next";

import { ContentPage } from "@/components/marketing/blocks";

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
    people: ["Prof. Ts. Dr Nizam Husen"],
  },
  {
    role: "Vice Chairman",
    people: ["Dr Shafiza Shariff"],
  },
  {
    role: "Advisors",
    people: ["Dr Nurashikin Saaludin", "AP. Ts. Dr Amna Saad", "Prof. Dr. Megat Farez Azril"],
  },
  {
    role: "Project Manager",
    people: ["Dr Hannah Sofian"],
  },
  {
    role: "Co-Project Managers",
    people: [
      "Dr Norhaidah Abu Haris",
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
          "Noor Suzieany M.Radzali",
          "Fatin Nursyafiqah Norsham",
          "Shahidatul Arfah Bsharudin",
          "Sharifah Salmah Abdullah",
        ],
      },
      {
        name: "Digital Media",
        members: ["Kamarulzaman Ithnain", "Ts. Mohd Khairi Azhari", "Ahmad Faris"],
      },
      {
        name: "Publicity & Sponsorship",
        members: [
          "Aruna Azariah Rajendram",
          "Ts Nurdatillah Hasim",
          "AP Dr Wardatul Aisyah",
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
          "Ts Diyana Binti Ab Kadir",
          "Azrai Bin Abdul Aziz",
          "Suraya Binti Mohktaza Zain",
          "Hilmi Bin Mohd Salleh",
          "Ts. Mohd Hanif Faiq Bin Mohd Hashim",
          "Mohamad Zaky Bin Hairuddin",
          "Wan Muhammad Amir Bin Wan Isa",
          "Ts Nor Azlina Binti Ali",
        ],
      },
      {
        name: "Registration, Judging, Evaluation & Awards (PG)",
        members: [
          "Ts. Dr Masyarah Zulhaida Masmuzidin",
          "Dr Nur Syahela Hussien",
          "Dr Roziyani Rawi",
          "Ts. Dr Alia Amira Abd Rahman",
        ],
      },
      {
        name: "Publication",
        members: ["Ts Norsuhaili Binti Seid", "Shadil Akimi Bin Zainal Abidin", "Ts. Faridah Binti Yahya"],
      },
    ],
  },
];

function MemberList({ members }: { members: string[] }) {
  if (members.length === 0) return null;
  return (
    <ol className="list-decimal space-y-1 pl-5">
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
        <table className="w-full min-w-[40rem] border-collapse text-left text-sm text-white/90">
          <caption className="sr-only">I-CRIVE 2027 organising committee</caption>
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
                    <th className="px-4 py-4 font-semibold text-white" scope="row">
                      {index === 0 ? section.role : ""}
                    </th>
                    <td className="px-4 py-4">
                      {team.lead ?? (index === 0 ? section.people.join(", ") : "")}
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-semibold text-white">{team.name}</p>
                      <div className="mt-2">
                        <MemberList members={team.members} />
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr key={section.role} className="border-b border-white/10 align-top">
                  <th className="px-4 py-4 font-semibold text-white" scope="row">
                    {section.role}
                  </th>
                  <td className="px-4 py-4" colSpan={2}>
                    {section.people.join(", ")}
                  </td>
                </tr>
              )
            )}
          </tbody>
        </table>
      </div>
    </ContentPage>
  );
}
