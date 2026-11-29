export const extractionFieldKeys = [
  "studentName",
  "certificateId",
  "institutionName",
  "courseName",
  "issueDate",
  "certificateType",
] as const;

export type ExtractionField = (typeof extractionFieldKeys)[number];
export type CertificateExtraction = Record<ExtractionField, string | null> & {
  uncertainFields: ExtractionField[];
};

export type CertificateFinding = {
  field: ExtractionField | "duplicate";
  kind: "manual_review" | "mismatch";
  message: string;
};

export type CertificateAssessment = {
  status:
    "no_issue_detected" | "needs_manual_review" | "information_mismatch" | "unable_to_analyze";
  findings: CertificateFinding[];
};

export type ExistingCertificateSummary = {
  certificateCode: string;
  studentName: string;
  course: string;
  certificateType: string;
  issueDate: string;
};

export function assessCertificateExtraction(
  extracted: CertificateExtraction,
  officialInstitution: string,
  knownStudents: string[],
  existingCertificates: ExistingCertificateSummary[],
): CertificateAssessment {
  const findings: CertificateFinding[] = [];
  const add = (finding: CertificateFinding) => {
    if (!findings.some((item) => item.field === finding.field && item.message === finding.message))
      findings.push(finding);
  };
  const labels: Record<ExtractionField, string> = {
    studentName: "Student name",
    certificateId: "Certificate ID",
    institutionName: "Institution name",
    courseName: "Course or degree",
    issueDate: "Issue date",
    certificateType: "Certificate type",
  };

  for (const field of extractionFieldKeys) {
    if (!extracted[field]?.trim()) {
      add({ field, kind: "manual_review", message: `${labels[field]} is missing or unreadable.` });
    } else if (extracted.uncertainFields.includes(field)) {
      add({
        field,
        kind: "manual_review",
        message: `${labels[field]} was marked uncertain and needs review.`,
      });
    }
  }

  if (
    extracted.certificateId?.trim() &&
    !/^CC-\d{4}-[A-Z0-9]{6,8}$/i.test(extracted.certificateId.trim())
  ) {
    add({
      field: "certificateId",
      kind: "mismatch",
      message: "Certificate ID does not match the expected CertiChain format.",
    });
  }

  const normalize = (value: string) =>
    value
      .normalize("NFKC")
      .trim()
      .toLocaleLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ");
  if (
    extracted.institutionName?.trim() &&
    normalize(extracted.institutionName) !== normalize(officialInstitution)
  ) {
    add({
      field: "institutionName",
      kind: "mismatch",
      message: "The printed institution name differs from your institution's registered name.",
    });
  }

  if (extracted.issueDate?.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(extracted.issueDate.trim())) {
    add({
      field: "issueDate",
      kind: "manual_review",
      message: "The issue date uses a different format; confirm the exact date before continuing.",
    });
  }

  if (
    extracted.studentName?.trim() &&
    knownStudents.length > 0 &&
    !knownStudents.some((name) => normalize(name) === normalize(extracted.studentName ?? ""))
  ) {
    add({
      field: "studentName",
      kind: "manual_review",
      message:
        "No enrolled student record matches this name exactly; choose the correct student before issuing.",
    });
  }

  const candidateCode = extracted.certificateId?.trim().toUpperCase();
  const candidateName = extracted.studentName ? normalize(extracted.studentName) : "";
  const candidateCourse = extracted.courseName ? normalize(extracted.courseName) : "";
  const candidateType = extracted.certificateType ? normalize(extracted.certificateType) : "";
  const codeMatch = candidateCode
    ? existingCertificates.find((record) => record.certificateCode.toUpperCase() === candidateCode)
    : undefined;

  if (codeMatch) {
    const differs =
      (candidateName && normalize(codeMatch.studentName) !== candidateName) ||
      (candidateCourse && normalize(codeMatch.course) !== candidateCourse) ||
      (candidateType && normalize(codeMatch.certificateType) !== candidateType) ||
      (extracted.issueDate && codeMatch.issueDate !== extracted.issueDate);
    if (differs) {
      add({
        field: "certificateId",
        kind: "mismatch",
        message: "This certificate ID already has a record with different details.",
      });
    } else {
      add({
        field: "duplicate",
        kind: "manual_review",
        message: "This certificate ID already exists in your institution's records.",
      });
    }
  }

  const possibleDuplicate =
    !codeMatch &&
    existingCertificates.some(
      (record) =>
        candidateName &&
        candidateCourse &&
        normalize(record.studentName) === candidateName &&
        normalize(record.course) === candidateCourse &&
        (!extracted.issueDate || record.issueDate === extracted.issueDate),
    );
  if (possibleDuplicate) {
    add({
      field: "duplicate",
      kind: "manual_review",
      message: "A similar certificate record may already exist for this student and course.",
    });
  }

  return {
    status: findings.some((finding) => finding.kind === "mismatch")
      ? "information_mismatch"
      : findings.length > 0
        ? "needs_manual_review"
        : "no_issue_detected",
    findings,
  };
}

export function normalizeExtractedValue(value: string | null) {
  return value?.trim() ?? "";
}
