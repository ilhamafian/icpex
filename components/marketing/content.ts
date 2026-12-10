export const WHY_JOIN = [
  {
    title: "International Exposure",
    body: "Showcase innovation and research on an international platform.",
  },
  {
    title: "Awards & Recognition",
    body: "Compete for recognition of outstanding projects and research presentations.",
  },
  {
    title: "Innovation Excellence",
    body: "Demonstrate creative ideas and practical solutions to real-world challenges.",
  },
  {
    title: "Networking Opportunities",
    body: "Connect with academics, researchers and industry professionals.",
  },
  {
    title: "Publication Opportunities",
    body: "Explore an ISBN abstract book and optional full-paper consideration in JTeC.",
  },
  {
    title: "Professional Development",
    body: "Strengthen research communication and presentation skills.",
  },
] as const;

const SHARED_DATES = [
  {
    date: "1 DEC 2026",
    title: "Registration Opens",
    detail: "Registration and submission begin.",
  },
  {
    date: "14 FEB 2027",
    title: "Registration Closes",
    detail: "Last day to register.",
  },
  {
    date: "28 FEB 2027",
    title: "Payment & Submission Deadline",
    detail: "Payment, project videos and optional full papers.",
  },
] as const;

const RESULTS_DATE = {
  date: "31 MAR 2027",
  title: "Results Announcement",
  detail: "Competition winners announced.",
} as const;

export const UG_DATES = [
  ...SHARED_DATES,
  {
    date: "14–26 MAR 2027",
    title: "Judging Period",
    detail: "Jury assessment of submitted projects.",
  },
  RESULTS_DATE,
] as const;

export const PG_DATES = [
  ...SHARED_DATES,
  {
    date: "24–25 MAR 2027",
    title: "5MT Video Presentation Playback and Live Q&A ",
    detail: "Session (Online via Microsoft Teams)",
  },
  RESULTS_DATE,
] as const;

export const UG_TRACKS = [
  { label: "Track 1", title: "Artificial Intelligence & Software System" },
  { label: "Track 2", title: "Cybersecurity & Digital Forensics" },
  { label: "Track 3", title: "IoT & Networking Systems" },
  { label: "Track 4", title: "Visualisation, Design & Creative Digital Media" },
  { label: "Track 5", title: "Engineering & Industrial Innovation" },
  { label: "Track 6", title: "Social Innovation & Community Impact" },
] as const;

export const UG_GUIDELINES = [
  {
    text: "The competition is open to undergraduate students from local and international higher education institutions. The project leader MUST be an undergraduate student.",
  },
  {
    text: "Each team must select only ONE (1) competition track for each registered project.",
  },
  {
    text: "Each team may consist of a minimum of ONE (1) and a maximum of FIVE (5) undergraduate students.",
  },
  {
    text: "Each team must have an academic advisor or supervisor affiliated with the same institution as the team.",
  },
  {
    text: "There is no limit to the number of participating teams from each institution.",
  },
  {
    text: "Each innovation project requires a separate registration. Participants may be involved in multiple innovation projects, provided that each project is registered separately.",
  },
  {
    text: "All innovation projects must comply with the following eligibility requirements:",
    points: [
      "The innovation must be original and must not constitute plagiarism or unauthorised reproduction of another person's work.",
      "The innovation must comply with applicable ethical standards and must not promote activities that could harm public health, safety or welfare.",
      "The innovation must not infringe any intellectual property (IP) rights or be subject to unresolved IP disputes.",
    ],
  },
  {
    text: "Participants are responsible for verifying the accuracy and completeness of all submitted information and materials. The organiser shall not be responsible for errors in participant-provided information appearing in the programme book or other competition materials.",
  },
  {
    text: "Participants must comply with all competition rules and instructions issued by the organising committee. Failure to comply may result in disqualification.",
  },
  {
    text: "The decisions of the judging panel are final, and no appeals regarding the competition results will be entertained.",
  },
  {
    text: "All cash prizes will be awarded in Malaysian Ringgit (MYR).",
  },
] as const;

export const PG_TRACKS = [
  { label: "Research track 1", title: "AI, Data Science & Digital Technologies" },
  { label: "Research track 2", title: "Engineering & Industrial Innovation" },
  {
    label: "Research track 3",
    title: "Creative Digital Media, Visualisation & Human-Centred Technologies",
  },
] as const;

export const PG_GUIDELINES = [
  {
    text: "The competition is open to postgraduate students (Master's and PhD) from local and international higher education institutions.",
  },
  {
    text: "Participation is individual only. Each participant must be a currently enrolled postgraduate student.",
  },
  {
    text: "Each participant must have a research supervisor affiliated with their respective institution.",
  },
  {
    text: "There is no limit to the number of participants from each institution.",
  },
  {
    text: "Each research project requires a separate registration. Participants may submit more than one research project, subject to separate registration and payment for each entry.",
  },
  {
    text: "Each research submission must comply with the following eligibility requirements:",
    points: [
      "The research must be original and must not constitute plagiarism or unauthorised reproduction of another person's work.",
      "The research must comply with applicable ethical standards and must not promote activities that could harm public health, safety or welfare.",
      "The research must not infringe any intellectual property (IP) rights or be subject to unresolved IP disputes.",
    ],
  },
  {
    text: "Participants are responsible for ensuring that all submitted information and materials are accurate and complete. The organiser shall not be responsible for errors in submitted information, including those appearing in the programme book or competition materials.",
  },
  {
    text: "Participants must comply with all competition rules and instructions issued by the organising committee. Failure to comply may result in disqualification.",
  },
  {
    text: "The decisions of the judging panel are final, and no appeals regarding the competition results will be entertained.",
  },
  {
    text: "All cash prizes will be awarded in Malaysian Ringgit (MYR).",
  },
] as const;

export const OBJECTIVES = [
  {
    title: "Foster Innovation",
    body: "Encourage creative solutions to real-world challenges.",
  },
  {
    title: "Research Excellence",
    body: "Showcase undergraduate innovation and postgraduate research.",
  },
  {
    title: "Strengthen Collaboration",
    body: "Connect students, researchers and industry professionals.",
  },
  {
    title: "Create Impact",
    body: "Recognise innovations that benefit industry and society.",
  },
] as const;

export const ABSTRACT_REQUIREMENTS = [
  "Maximum 300 words",
  "3–5 relevant keywords",
  "Clear and informative project title",
  "Written in English",
  "Original work representing the submitted project",
];

export const ABSTRACT_CONTENT = [
  "Background / context of the project",
  "Problem statement and project objectives",
  "Proposed solution and methodology",
  "Key results or expected outcomes",
  "Originality, significance and potential impact",
];

export const VIDEO_CONTENT = [
  "Project title and participant information",
  "Background, problem statement and objectives",
  "Proposed solution / product overview",
  "Originality and distinctive features",
  "System or prototype demonstration",
  "Usefulness, impact and future potential",
];

export const VIDEO_RULES = [
  "Upload to YouTube as Unlisted; submit the link through the official portal.",
  "Ensure clear audio, readable text and accessible video.",
  "AI tools may assist production but must not fabricate project results or demonstrations.",
  "Respect copyright, privacy and academic integrity.",
];

export const PAPER_REQUIREMENTS = [
  "Maximum EIGHT (8) pages",
  "Use the official I-CRIVE full-paper template",
  "Follow the template’s prescribed formatting, sections, citations and references",
];

export const POSTER_REQUIREMENTS = [
  "Participants shall use ONE (1) static PowerPoint slide (research poster) for the video presentation.",
  "The poster shall include a clear and informative project title.",
  "All poster content shall be presented in English.",
  "The poster shall accurately represent the original submitted research project.",
  "The poster shall clearly present the research's objectives, methodology, outcomes, and contributions.",
  "The poster shall be professional in appearance and suitable for assessment in a recorded presentation format."
];

export const POSTER_CONTENT = [
  "Content should be concise, visually engaging and logically organised.",
  "Relevant diagrams, illustrations, graphs and images are encouraged to enhance understanding.",
  "Text and visuals must be clear and readable.",
];

export const LIVE_REQUIREMENTS = [
  "Participants must submit a pre-recorded video to be played during the scheduled live presentation session.",
  "The duration of the video presentation must not exceed five (5) minutes.",
  "The presentation must be delivered in English.",
  "Presentations must use spoken narration only. Poems, raps, songs, or other non-standard formats are not allowed.",
  "Only one static PowerPoint slide, serving as a research poster, may be displayed during the video.",
  "Additional slides, animations, props, demonstrations, or supplementary materials are not permitted.",
  "Presenters must attend the scheduled live presentation and Q&A session via Microsoft Teams.",
  "After the recorded video is played, presenters must be available to answer questions from the evaluation panel during the live Q&A session.",
  "Failure to attend the live Q&A session may impact the evaluation process.",
];

export const LIVE_CONTENT = [
  "Research problem and significance",
  "Research objectives",
  "Methodology / research approach",
  "Key findings or expected contributions",
  "Research impact and conclusion",
  "Follow the official instructions and judging criteria",
];

export const UG_VIDEO_CRITERIA = [
  "Innovation and originality",
  "Creativity in the proposed solution",
  "Problem–solution alignment",
  "Clarity of technical specifications",
  "Technical complexity and appropriateness",
  "Design process and implementation",
  "Functionality and effectiveness of the demonstration",
  "Practicality and feasibility",
  "Potential impact and benefits",
  "Visual presentation and narration quality",
  "Effective time management within the ten-minute video limit",
];

export const UG_ABSTRACT_CRITERIA = [
  "Clear and informative project title",
  "Background and context of the project",
  "Problem statement and objectives",
  "Proposed solution and methodology",
  "Key results or outcomes",
  "Originality, significance and potential impact",
  "Clarity, conciseness and readability",
  "Maximum 300 words with 3–5 relevant keywords",
];

export const FULL_PAPER_CRITERIA = [
  "Abstract clarity and completeness",
  "Research problem justification",
  "Literature review adequacy",
  "Clarity of research objectives",
  "Appropriateness of research design and methodology",
  "Results and analysis",
  "Discussion and interpretation",
  "Conclusion and research contribution",
  "Organisation and content flow",
  "Quality and clarity of figures and tables",
  "Relevance and currency of references",
];

export const PG_POSTER_CRITERIA = [
  "Clarity and effectiveness of the introduction and background",
  "Clear articulation of the research problem and objectives",
  "Concise and appropriate explanation of the research methodology",
  "Clear presentation of key findings, outcomes, or expected results",
  "Significance, originality, and potential contribution of the research",
  "Logical structure, organization, and flow of the presentation",
  "Ability to communicate complex research concepts to a non-specialist audience",
  "Clarity, confidence, professionalism, and appropriate pacing in the video narration",
  "Overall effectiveness of delivery and audience engagement",
  "Effective management of the five-minute time limit",
  "Ability to respond accurately and confidently to evaluation panel questions",
  "Demonstration of subject knowledge and understanding in the Q&A session",
  "Ability to provide clear, relevant, and well-reasoned answers to questions",
  "Professionalism, communication skills, and composure in the Q&A session",
];

export const PG_LIVE_CRITERIA = [
  "Clear introduction and research background",
  "Clear explanation of research problem and objectives",
  "Concise explanation of research methodology",
  "Key findings or expected outcomes",
  "Significance and potential contribution of the research",
  "Logical presentation flow",
  "Ability to explain complex research concepts to a non-specialist audience",
  "Clarity of speech, confidence and appropriate pace",
  "Audience engagement and presentation delivery",
  "Effective time management within the five-minute presentation limit",
];

export const JURY_CALL_RULES = [
  {
    title: "1. Qualifications and Experience",
    text: "Applicants must possess prior experience in innovation or research competitions and are prohibited from participating in I-CRIVE 2027 as a participant, team leader, team member, or supervisor.",
  },
  {
    title: "2. Appointment Process",
    text: "Successful applicants will receive an official appointment letter via email. Any withdrawal following appointment must be communicated promptly to the Secretariat.",
  },
  {
    title: "3. Conflict of Interest Policy",
    text: "Jurors are required to declare any conflict of interest involving participants, including family members, colleagues, or students, and must refrain from evaluating the related entry. Non-compliance may result in disqualification of both the juror and the entry.",
  },
  {
    title: "4. Standards of Professional Conduct",
    text: "Jurors are expected to evaluate all entries in a fair, objective, and confidential manner.",
  },
] as const;

export const REVIEWER_CALL_RULES = [
  {
    title: "Your Feedback",
    text: "Your expertise helps maintain the quality and impact of JTeC. As a reviewer, you will evaluate assigned papers and provide constructive feedback to help authors improve their work and support the publication process.",
  },
  {
    title: "Appointment & Notification",
    text: "Selected reviewers will receive an official appointment letter via email. If you are unable to continue after accepting the appointment, please inform the secretariat at your earliest convenience so that suitable arrangements can be made.",
  },
  {
    title: "Reviewer Selection",
    text: "Reviewers are matched with submissions based on their expertise and experience. The editorial board carefully selects reviewers to ensure a fair and rigorous review process and reserves the right to make changes to reviewer appointments when necessary.",
  },
] as const;

export const REVIEWER_CALL_CLOSING =
  "We appreciate your willingness to contribute to the academic community and support the success of I-CRIVE 2027 and JTeC.";

export const JURY_DECLARATION =
  "I declare that the information above is correct and that I have no conflict of interest in this competition. I will respect the confidentiality of each participant's ideas.";

export const REVIEWER_DECLARATION =
  "I declare that I have read the role and responsibilities of an I-CRIVE 2027 reviewer. I understand that the I-CRIVE 2027 editorial board decides whether I am selected, and that I may be removed without prior notice if I do not fulfil my duties. I am solely responsible for my actions.";

export const AWARD_GROUPS = [
  {
    title: "Undergraduate Innovation Project Competition",
    awards: [
      { amount: "RM 300", title: "Best Video" },
      { amount: "RM 200", title: "Best Paper" },
      { amount: "RM 150", title: "Best Abstract" },
    ],
  },
  {
    title: "Five-Minute Thesis (5MT) Competition",
    awards: [
      { amount: "RM 300", title: "Best Presenter" },
      { amount: "RM 200", title: "Best Paper" },
      { amount: "RM 150", title: "Best Poster" },
    ],
  },
] as const;
