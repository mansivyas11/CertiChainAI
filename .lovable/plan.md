# PDF Upload Verification & Cryptographic Fingerprint Checker

Enhance `/verify` so uploading a certificate PDF verifies its exact binary integrity against the issuer's stored SHA-256 fingerprint, detecting any tampering or modifications.

## Proposed Changes

### 1. Connect Client-Side PDF Upload to `verifyPdf` Server Function
- In `src/routes/verify.index.tsx`:
  - Wire up `verifyPdf` server function alongside `verifyCertificate`.
  - When a user uploads a PDF file:
    - Convert file bytes to base64.
    - Extract any certificate ID in the filename (if present) as an optional hint.
    - Submit to `verifyPdf`.
  - Handle loading states and file size guards (up to 10MB).

### 2. Rich Verification Result UI for Uploads
- Add an in-tab verification result card directly on `/verify` when a file is checked:
  - **Match (Verified Genuine)**: Green badge indicating "100% Genuine & Unaltered". Displays student name, institution, certificate code, issue date, verified SHA-256 checksum, and a link to the permanent public record.
  - **Mismatch (Tampered / Altered)**: High-visibility warning alert indicating that the file contents have been altered or forged since the institution issued it. Displays the computed hash vs expected hash.
  - **Not Found**: Clear guidance when neither the document hash nor certificate ID matches any issuer record.
  - **Clear / Re-upload button**: Allows checking another file without refreshing.

### 3. Verification Page Polish
- Ensure error and edge cases (corrupt PDF, file too large, non-PDF files) display friendly, helpful guidance.

## Technical Details
- File reader using `FileReader.readAsDataURL` client-side to stream to `verifyPdf`.
- Reuses existing `verifyPdf` server function in `src/lib/certichain.functions.ts` which runs `sha256Hex()` and reads PDF metadata via `pdf-lib`.
- Zero database schema changes required.
