import { IconArrowLeft } from "@tabler/icons-react";
import Link from "next/link";

import { DocumentUploadForm } from "@/components/DocumentUploadForm";
import {
  mutedTextClassName,
  paperCardClassName,
} from "@/components/marketing/paperStyles";
import { loadDocumentUploadPage } from "@/utils/documentUpload";

type UploadPageProps = {
  params: Promise<{ token: string }>;
};

export default async function UploadPage({ params }: UploadPageProps) {
  const { token } = await params;
  const upload = await loadDocumentUploadPage(token);

  return (
    <div className="mx-auto w-full max-w-3xl px-6 pt-8 pb-14 sm:pt-10 sm:pb-16">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/80 transition-colors hover:text-[#e8b84a]"
      >
        <IconArrowLeft className="size-4" aria-hidden />
        Home
      </Link>
      {upload ? <UploadDetails token={token} upload={upload} /> : <Unavailable />}
    </div>
  );
}

function Unavailable() {
  return (
    <>
      <p className="mt-8 text-xs font-semibold tracking-[0.2em] text-[#e8b84a] uppercase">
        I-CRIVE 2027
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-balance text-white sm:text-5xl">
        Upload link unavailable
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/80">
        This link is invalid. Use the upload link from the latest email, or
        contact the secretariat.
      </p>
    </>
  );
}

function UploadDetails({
  token,
  upload,
}: {
  token: string;
  upload: NonNullable<Awaited<ReturnType<typeof loadDocumentUploadPage>>>;
}) {
  return (
    <>
      <p className="mt-8 text-xs font-semibold tracking-[0.2em] text-[#e8b84a] uppercase">
        I-CRIVE 2027
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-balance text-white sm:text-5xl">
        Documents for {upload.registrationNumber}
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/80">
        {upload.projectTitle}
        {upload.trackName ? ` · ${upload.trackName}` : ""}
        {upload.deadline ? `. Submit by ${upload.deadline}.` : "."}
      </p>
      <div className="mt-6 h-px w-full bg-[#e8b84a]" />
      <section
        className={`${paperCardClassName} mt-10 px-5 py-6 text-[#10243c] sm:px-7 sm:py-7`}
      >
        {upload.submitted ? (
          <Submitted upload={upload} />
        ) : (
          <DocumentUploadForm token={token} requirements={upload.requirements} />
        )}
      </section>
    </>
  );
}

function Submitted({
  upload,
}: {
  upload: NonNullable<Awaited<ReturnType<typeof loadDocumentUploadPage>>>;
}) {
  return (
    <>
      <h2 className="text-lg font-bold tracking-tight text-[#8a6410]">
        Submission received
      </h2>
      <p className={`mt-2 ${mutedTextClassName}`}>
        These documents have been submitted. To correct or replace a file,
        contact the secretariat.
      </p>
      <ul className="mt-4 flex flex-col gap-3 text-sm">
        {upload.requirements.map((requirement) => (
          <li key={requirement.requirementId}>
            <span className="font-medium">{requirement.label}</span>
            {requirement.fileUrl ? (
              <a
                href={requirement.fileUrl}
                target="_blank"
                rel="noreferrer"
                className="block break-all text-[#10243c] underline underline-offset-4 hover:text-[#8a6410]"
              >
                {requirement.inputType === "LINK"
                  ? requirement.fileUrl
                  : requirement.fileName || requirement.fileUrl}
              </a>
            ) : (
              <span className={`block ${mutedTextClassName}`}>
                {requirement.fileName
                  ? requirement.fileName
                  : requirement.required
                    ? "Missing"
                    : "Not submitted"}
              </span>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
