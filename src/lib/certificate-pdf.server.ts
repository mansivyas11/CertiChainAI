// Server-only: renders the certificate PDF and computes its SHA-256 fingerprint.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";

export interface PdfInput {
  code: string;
  studentName: string;
  studentCode: string;
  course: string;
  type: string;
  institution: string;
  issueDate: string;
  expiryDate?: string | null;
  grade?: string | null;
  description?: string | null;
  verifyUrl: string;
}

// Standard PDF fonts only cover Latin-1; replace anything else so rendering never fails.
const clean = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");

const NAVY = rgb(0.11, 0.17, 0.33);
const TEAL = rgb(0.1, 0.55, 0.45);
const MUTED = rgb(0.38, 0.42, 0.5);

function center(page: PDFPage, text: string, y: number, font: PDFFont, size: number, color = NAVY) {
  const t = clean(text);
  const w = font.widthOfTextAtSize(t, size);
  page.drawText(t, { x: (page.getWidth() - w) / 2, y, size, font, color });
}

function fit(font: PDFFont, text: string, max: number, size: number) {
  let s = size;
  while (s > 10 && font.widthOfTextAtSize(clean(text), s) > max) s -= 1;
  return s;
}

function wrap(font: PDFFont, text: string, size: number, max: number) {
  const words = clean(text).split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(next, size) > max && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

const fmtDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

export async function renderCertificatePdf(i: PdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${i.type} — ${i.studentName}`);
  doc.setSubject(i.code);
  doc.setKeywords(["CertiChain AI", i.code]);
  doc.setProducer("CertiChain AI");
  doc.setCreator("CertiChain AI");

  const page = doc.addPage([841.89, 595.28]); // A4 landscape
  const W = page.getWidth(),
    H = page.getHeight();
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const serifB = await doc.embedFont(StandardFonts.TimesRomanBold);
  const serifI = await doc.embedFont(StandardFonts.TimesRomanItalic);
  const sans = await doc.embedFont(StandardFonts.Helvetica);
  const sansB = await doc.embedFont(StandardFonts.HelveticaBold);

  // Borders
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(0.99, 0.985, 0.97) });
  page.drawRectangle({
    x: 22,
    y: 22,
    width: W - 44,
    height: H - 44,
    borderColor: NAVY,
    borderWidth: 3,
  });
  page.drawRectangle({
    x: 32,
    y: 32,
    width: W - 64,
    height: H - 64,
    borderColor: TEAL,
    borderWidth: 0.8,
  });

  // Header
  center(
    page,
    i.institution.toUpperCase(),
    H - 92,
    sansB,
    fit(sansB, i.institution.toUpperCase(), W - 200, 15),
    NAVY,
  );
  page.drawLine({
    start: { x: W / 2 - 60, y: H - 106 },
    end: { x: W / 2 + 60, y: H - 106 },
    thickness: 1,
    color: TEAL,
  });
  center(page, i.type, H - 150, serifB, fit(serifB, i.type, W - 160, 38));
  center(page, "This is to certify that", H - 192, serifI, 15, MUTED);
  center(page, i.studentName, H - 240, serifB, fit(serifB, i.studentName, W - 200, 34));
  page.drawLine({
    start: { x: W / 2 - 180, y: H - 252 },
    end: { x: W / 2 + 180, y: H - 252 },
    thickness: 0.6,
    color: MUTED,
  });
  center(page, "has successfully completed", H - 280, serifI, 14, MUTED);
  center(page, i.course, H - 310, serifB, fit(serifB, i.course, W - 200, 22));

  let y = H - 336;
  if (i.grade) {
    center(page, `Grade / Achievement: ${i.grade}`, y, serif, 13, NAVY);
    y -= 20;
  }
  if (i.description) {
    for (const l of wrap(serif, i.description, 11.5, W - 260)) {
      center(page, l, y, serif, 11.5, MUTED);
      y -= 15;
    }
  }

  // Footer details (left)
  const fx = 70,
    fy = 120;
  const row = (label: string, value: string, yy: number) => {
    page.drawText(label, { x: fx, y: yy, size: 8.5, font: sansB, color: MUTED });
    page.drawText(clean(value), { x: fx + 92, y: yy, size: 10, font: sans, color: NAVY });
  };
  row("CERTIFICATE ID", i.code, fy);
  row("STUDENT ID", i.studentCode, fy - 17);
  row("ISSUE DATE", fmtDate(i.issueDate), fy - 34);
  if (i.expiryDate) row("VALID UNTIL", fmtDate(i.expiryDate), fy - 51);

  // QR (right)
  const qr = QRCode.create(i.verifyUrl, { errorCorrectionLevel: "M" });
  const n = qr.modules.size,
    qs = 92,
    cell = qs / n,
    qx = W - 70 - qs,
    qy = 62;
  const quietZone = 4 * cell;
  page.drawRectangle({
    x: qx - quietZone,
    y: qy - quietZone,
    width: qs + quietZone * 2,
    height: qs + quietZone * 2,
    color: rgb(1, 1, 1),
  });
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      if (qr.modules.get(r, c))
        page.drawRectangle({
          x: qx + c * cell,
          y: qy + (n - 1 - r) * cell,
          width: cell,
          height: cell,
          color: rgb(0, 0, 0),
        });
    }
  const scan = "Scan to verify";
  page.drawText(scan, {
    x: qx + (qs - sans.widthOfTextAtSize(scan, 8)) / 2,
    y: qy + qs + quietZone + 5,
    size: 8,
    font: sans,
    color: MUTED,
  });

  // Platform line
  center(page, "Verification powered by CertiChain AI", 50, sansB, 8.5, TEAL);
  const url = clean(i.verifyUrl);
  page.drawText(url, { x: fx, y: 50, size: 7.5, font: sans, color: MUTED, maxWidth: 240 });

  return await doc.save();
}

export async function sha256Hex(bytes: Uint8Array) {
  const buf = await crypto.subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
