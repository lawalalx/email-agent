function normalizePathForEmail(pathValue: string): string {
  return pathValue.replace(/\\/g, "/").trim();
}

function stripTrailingWhitespace(text: string): string {
  return text.replace(/\s+$/, "");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

export function cleanDraftReply(draftBody: string): string {
  const senderName = String(process.env.EMAIL_SIGNATURE_NAME || "").trim();
  let cleaned = String(draftBody || "").trim();

  cleaned = cleaned.replace(/^\s*(i\s*('| a)?m\s+unable\s+to[^\n]*\n?)+/i, "");
  cleaned = cleaned.replace(/^\s*however,?\s+here(?:'| i)?s\s+the\s+email\s+body\s+text\s+you\s+can\s+use\s*:?\s*/i, "");
  cleaned = cleaned.replace(/^\s*(here(?:'| i)?s\s+the\s+(?:draft\s+)?reply\s+body\s*:?)+\s*/i, "");
  cleaned = cleaned.replace(/^\s*-{3,}\s*/gm, "");
  cleaned = cleaned.replace(/^\s*Subject\s*:\s*Re\s*:\s*.*$/im, "");
  cleaned = cleaned.replace(/^\s*Body:\s*/i, "");
  cleaned = cleaned.replace(/^\s*Body:\s*$/gim, "");

  if (senderName) {
    cleaned = cleaned.replace(/\[\s*Your\s+Name\s*\]/gi, senderName);
  } else {
    cleaned = cleaned.replace(/\[\s*Your\s+Name\s*\]/gi, "");
  }

  cleaned = cleaned.replace(/\n{3,}/g, "\n\n");
  return cleaned.trim();
}

type EmailSignatureFormat = "plain" | "html";

interface EmailSignatureOptions {
  format?: EmailSignatureFormat;
}

function textToHtml(text: string): string {
  return escapeHtml(text).replace(/\r?\n/g, "<br />");
}

export function applyEmailSignature(draftBody: string, options: EmailSignatureOptions = {}): string {
  const format: EmailSignatureFormat = options.format || "plain";
  const companyName = String(process.env.EMAIL_SIGNATURE_COMPANY_NAME || "").trim();
  const senderName = String(process.env.EMAIL_SIGNATURE_NAME || "").trim();
  const imageUrl = String(process.env.EMAIL_SIGNATURE_IMAGE_URL || "").trim();
  const validImageUrl = isHttpUrl(imageUrl) ? imageUrl : "";
  const bodyText = stripTrailingWhitespace(String(draftBody || ""));

  if (!companyName && !senderName && !validImageUrl) {
    return format === "html" ? textToHtml(bodyText) : bodyText;
  }

  if (format === "html") {
    const htmlLines: string[] = ["--"];
    if (senderName) htmlLines.push(escapeHtml(senderName));
    if (companyName) htmlLines.push(escapeHtml(companyName));
    if (validImageUrl) {
      htmlLines.push(`<img src=\"${escapeHtml(validImageUrl)}\" alt=\"Signature\" style=\"max-width:220px;height:auto;\" />`);
    }

    return `${textToHtml(bodyText)}<br /><br />${htmlLines.join("<br />")}`;
  }

  const signatureLines: string[] = ["--"];
  if (senderName) signatureLines.push(senderName);
  if (companyName) signatureLines.push(companyName);

  return `${bodyText}\n\n${signatureLines.join("\n")}`;
}
