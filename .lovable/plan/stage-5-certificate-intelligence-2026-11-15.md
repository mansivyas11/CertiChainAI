# Stage 5 — Certificate Intelligence

## What will change

- Add an institution-only “Prepare from document” flow that accepts PDFs and common image files, extracts candidate certificate fields, and presents an editable review form. Extracted values never save or issue a certificate until a staff member confirms them.
- Analyze the uploaded document against the signed-in institution and existing certificate records, reporting missing/uncertain fields, ID or institution inconsistencies, date-format concerns, and possible duplicates as review findings—not as a fraud verdict.
- Add separate, evidence-based public verification sections for issuer record, stored PDF fingerprint, certificate status, and Algorand proof; unavailable proof remains clearly pending/unavailable.
- Add a short explanation action on certificate verification pages, grounded only in the verification facts already shown. It cannot alter status or produce an authenticity score.
- Keep existing branding, navigation, QR handling, certificate issuance, fingerprint checks, and blockchain behavior intact. No database changes or document storage are planned.

## Technical approach

- Use a protected TanStack server function for institution document analysis, authorize the institution before reading its records, and send only the uploaded document plus the minimum comparison fields to Lovable AI Gateway.
- Use streamed AI Gateway Responses calls consumed server-side, strict structured extraction output, and request-scoped gateway run-ID propagation. Treat malformed or unavailable AI output as “Unable to analyze”; never fabricate values or confidence.
- Reuse existing certificate/public verification data and PDF comparison logic. Keep public output limited to fields already exposed by the current public verification record.
- Verify implementation with focused unit tests, the project test suite, a live AI request where credentials permit, and public verification UI checks. Wallet-dependent blockchain submission remains blocked until the issuer wallet is configured.
