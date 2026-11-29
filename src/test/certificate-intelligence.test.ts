import { describe, expect, it } from "vitest";
import {
  assessCertificateExtraction,
  type CertificateExtraction,
} from "@/lib/certificate-intelligence";

const cleanExtraction: CertificateExtraction = {
  studentName: "Jordan Lee",
  certificateId: "CC-2026-ABC12345",
  institutionName: "Northfield College",
  courseName: "Applied Biology",
  issueDate: "2026-05-10",
  certificateType: "Diploma",
  uncertainFields: [],
};

describe("certificate document review", () => {
  it("flags an institution mismatch for manual review without declaring a certificate fake", () => {
    const result = assessCertificateExtraction(
      { ...cleanExtraction, institutionName: "Different College" },
      "Northfield College",
      ["Jordan Lee"],
      [],
    );
    expect(result.status).toBe("information_mismatch");
    expect(result.findings.some((finding) => finding.kind === "mismatch")).toBe(true);
    expect(JSON.stringify(result).toLowerCase()).not.toContain("fake");
  });

  it("requests a manual check for missing fields and a non-standard certificate ID", () => {
    const result = assessCertificateExtraction(
      { ...cleanExtraction, studentName: null, certificateId: "unknown-id" },
      "Northfield College",
      ["Jordan Lee"],
      [],
    );
    expect(result.status).toBe("information_mismatch");
    expect(
      result.findings.some(
        (finding) => finding.field === "studentName" && finding.kind === "manual_review",
      ),
    ).toBe(true);
    expect(
      result.findings.some(
        (finding) => finding.field === "certificateId" && finding.kind === "mismatch",
      ),
    ).toBe(true);
  });

  it("flags an existing matching record as a possible duplicate rather than issuing it", () => {
    const result = assessCertificateExtraction(
      cleanExtraction,
      "Northfield College",
      ["Jordan Lee"],
      [
        {
          certificateCode: cleanExtraction.certificateId ?? "",
          studentName: "Jordan Lee",
          course: "Applied Biology",
          certificateType: "Diploma",
          issueDate: "2026-05-10",
        },
      ],
    );
    expect(result.status).toBe("needs_manual_review");
    expect(result.findings.some((finding) => finding.field === "duplicate")).toBe(true);
  });
});
