/** Upload size caps, shared by the forms and the token route. */
const MB = 1024 * 1024;

export const MAX_DOCUMENT_BYTES = 25 * MB;
export const MAX_RECEIPT_BYTES = 10 * MB;
export const MAX_CV_BYTES = 10 * MB;
export const MAX_BANNER_BYTES = 10 * MB;
export const MAX_LOGO_BYTES = 4 * MB;

export function fileTooLargeError(file: { size: number }, maxBytes: number) {
  if (file.size <= maxBytes) return null;
  return `File must be ${maxBytes / MB} MB or smaller.`;
}
