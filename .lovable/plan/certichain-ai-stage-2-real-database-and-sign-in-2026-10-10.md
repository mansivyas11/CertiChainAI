# CertiChain AI — Stage 2: Real database and sign-in

The screens, branding, floating words and routes all stay the same. Only the data underneath changes: the browser-stored demo data is swapped for Lovable Cloud.

## What changes for you

- Institutions register with a real email and password. Accounts are stored securely, and passwords are never kept in our own tables.
- Institutions add students. Each student gets an **email invitation** with a link to set their own password. Nobody creates a shared or default password.
- Students sign in with their email (plus "Forgot password").
- Certificates, students and verification checks are saved permanently. Every institution sees only its own records, and each student sees only their own certificates.
- Anyone can still use `/verify` without signing in. A check shows only the certificate code, student name, course, institution, dates and status (Active / Revoked / Expired / Not found). Student emails and lists are never shown.
- Password reset page at `/reset-password`.

## Demo data

- The current demo records (Aarav Mehta, St. Xavier's, etc.) and the "Demo Institution" / "Demo Student" buttons are **removed**. Real accounts replace them.
- No mock certificate is marked as blockchain-verified. "Verified" is replaced by real statuses: Active, Revoked, Expired.
- To demo the app, you register an institution, add yourself as a student with a second email, and accept the invite.

## Technical section

Tables (all with timestamps, foreign keys and row-level security):

- `institutions` (name, institution_code unique, official_email)
- `profiles` (id = auth user, full_name, institution_id)
- `user_roles` (separate table, enum `institution_admin | student`). Roles can't be edited from the client.
- `students` (student_code unique per institution, full_name, email, course, enrollment_year, institution_id, profile_id)
- `certificates` (certificate_code unique, student_id, institution_id, course, certificate_type, issue_date, expiry_date, status `active|revoked`, revoked_at)
- `verification_logs` (certificate_id nullable, result)

Security:

- `has_role()` and `my_institution_id()` are security-definer helpers. Policies scope every read/write to the caller's institution or their own student row.
- Institution registration runs as a server function. It creates the auth user, the institution, the profile and the role in one go, so the role is assigned on the server.
- Add student, issue certificate and revoke all run as authenticated server functions that re-check the institution role. The invite uses the admin client on the server only.
- Public verification runs as a server function that returns only the safe fields and writes a verification log.
- The mock store becomes thin hooks over TanStack Query. Protected pages move under the managed sign-in gate, and the role check stays in the existing "Access Restricted" screen.

Not included in this stage: SHA-256, Algorand, AI features.
