import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { z } from "zod";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader, Protected } from "@/components/app-shell";
import { Field, FormError } from "@/components/auth-layout";
import { toast } from "sonner";
import { Spinner, StatusBadge } from "@/components/brand";
import { FingerprintBox } from "@/components/fingerprint";
import { useApp } from "@/lib/app-store";
import type { Certificate } from "@/lib/mock-data";
import {
  analyzeCertificateDocument,
  reviewCertificateFields,
} from "@/lib/certificate-intelligence.functions";
import {
  extractionFieldKeys,
  type CertificateAssessment,
  type CertificateExtraction,
  type ExtractionField,
} from "@/lib/certificate-intelligence";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/institution/certificates/new")({
  validateSearch: z.object({ student: z.string().optional() }),
  head: () => seo("Issue Certificate", "Generate a new verifiable certificate for a student."),
  component: () => (
    <Protected role="INSTITUTION">
      <Issue />
    </Protected>
  ),
});

const TYPES = [
  "Degree Certificate",
  "Diploma",
  "Course Completion",
  "Certificate of Merit",
  "Internship Certificate",
];
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const extractionLabels: Record<ExtractionField, string> = {
  studentName: "Student name",
  certificateId: "Certificate ID",
  institutionName: "Institution name",
  courseName: "Course or degree",
  issueDate: "Issue date",
  certificateType: "Certificate type",
};
const toBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
const inferMimeType = (file: File) => {
  if (["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(file.type))
    return file.type;
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf")) return "application/pdf";
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".webp")) return "image/webp";
  return "";
};

function Issue() {
  const { students, issueCertificate, user, openFile } = useApp();
  const analyzeDocument = useServerFn(analyzeCertificateDocument);
  const recheckFields = useServerFn(reviewCertificateFields);
  const open = async (dbId: string, dl: boolean) => {
    const e = await openFile(dbId, dl);
    if (e) toast.error(e);
  };
  const { student } = Route.useSearch();
  const [selId, setSelId] = useState<string | undefined>(student);
  const sel = students.find((s) => s.id === selId);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<Certificate | null>(null);
  const [courseValue, setCourseValue] = useState(sel?.course ?? "");
  const [typeValue, setTypeValue] = useState(TYPES[0] ?? "Degree Certificate");
  const [issueDateValue, setIssueDateValue] = useState(new Date().toISOString().slice(0, 10));
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [analysisMessage, setAnalysisMessage] = useState<string | null>(null);
  const [extraction, setExtraction] = useState<CertificateExtraction | null>(null);
  const [assessment, setAssessment] = useState<CertificateAssessment | null>(null);
  const [assessmentFresh, setAssessmentFresh] = useState(false);

  const analyzeFile = async (file: File, allowFreshAccessCheck = false) => {
    const mimeType = inferMimeType(file);
    if (!mimeType) {
      setAnalysisMessage("Choose a PDF, JPG, PNG, or WEBP certificate file.");
      return;
    }
    if (file.size > MAX_DOCUMENT_BYTES) {
      setAnalysisMessage("That file is larger than 10 MB.");
      return;
    }
    setDocumentFile(file);
    setAnalysisLoading(true);
    setAnalysisMessage(null);
    setExtraction(null);
    setAssessment(null);
    setAssessmentFresh(false);
    try {
      const result = await analyzeDocument({
        data: {
          fileBase64: await toBase64(file),
          fileName: file.name,
          mimeType,
          allowFreshAccessCheck,
        },
      });
      if (result.status === "ready") {
        setExtraction(result.extraction);
        setAssessment(result.assessment);
        setAssessmentFresh(true);
      } else {
        setAnalysisMessage(result.message);
      }
    } catch {
      setAnalysisMessage("The document could not be analyzed. Please try again.");
    } finally {
      setAnalysisLoading(false);
    }
  };

  const updateExtractedField = (field: ExtractionField, value: string) => {
    setExtraction((current) =>
      current
        ? {
            ...current,
            [field]: value || null,
            uncertainFields: current.uncertainFields.filter((item) => item !== field),
          }
        : current,
    );
    setAssessmentFresh(false);
  };

  const recheckExtraction = async () => {
    if (!extraction) return;
    setReviewLoading(true);
    setAnalysisMessage(null);
    try {
      const result = await recheckFields({ data: extraction });
      if (result.status === "ready") {
        setAssessment(result.assessment);
        setAssessmentFresh(true);
      } else {
        setAnalysisMessage(result.message);
      }
    } catch {
      setAnalysisMessage("The issuer records could not be checked. Try again later.");
    } finally {
      setReviewLoading(false);
    }
  };

  const useReviewedDetails = () => {
    if (
      !extraction ||
      !assessment ||
      !assessmentFresh ||
      assessment.status === "information_mismatch"
    )
      return;
    if (extraction.courseName) setCourseValue(extraction.courseName);
    if (extraction.certificateType && TYPES.includes(extraction.certificateType))
      setTypeValue(extraction.certificateType);
    if (extraction.issueDate && /^\d{4}-\d{2}-\d{2}$/.test(extraction.issueDate))
      setIssueDateValue(extraction.issueDate);
    const matchingStudent = students.find(
      (student) =>
        student.name.trim().toLowerCase() === extraction.studentName?.trim().toLowerCase(),
    );
    if (matchingStudent) setSelId(matchingStudent.id);
    setAnalysisMessage(
      "Reviewed values were copied into the issue form. Confirm the student and all details before generating a certificate.",
    );
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const f = {
      course: courseValue,
      type: typeValue,
      issueDate: issueDateValue,
      expiryDate: String(formData.get("expiryDate") ?? ""),
      grade: String(formData.get("grade") ?? ""),
      description: String(formData.get("description") ?? ""),
    };
    if (!sel) {
      setError("Please select a student.");
      return;
    }
    if (f.expiryDate && f.expiryDate < f.issueDate) {
      setError("Expiry date must be after the issue date.");
      return;
    }
    setError(null);
    setLoading(true);
    const cert = await issueCertificate({
      studentDbId: sel.dbId,
      course: f.course,
      type: f.type,
      issueDate: f.issueDate,
      expiryDate: f.expiryDate || undefined,
      grade: f.grade?.trim() || undefined,
      description: f.description?.trim() || undefined,
    });
    setLoading(false);
    if (typeof cert === "string") {
      setError(cert);
      return;
    }
    toast.success("Certificate created successfully.");
    setDone(cert);
  };

  if (done) {
    return (
      <div className="card mx-auto max-w-xl animate-scale-in p-8">
        <div className="text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-success" />
          <h1 className="mt-4 text-2xl font-bold">Certificate Created Successfully</h1>
        </div>
        <dl className="mt-6 divide-y rounded-xl border text-sm">
          {[
            ["Certificate ID", <span className="mono">{done.id}</span>],
            ["Student Name", done.studentName],
            ["Student ID", done.studentId],
            ["Type", done.type],
            ["Course", done.course],
            ["Institution", done.institution],
            ["Issue Date", done.issueDate],
            ["Status", <StatusBadge status={done.status} />],
          ].map(([k, v], i) => (
            <div key={i} className="flex items-center justify-between gap-4 px-4 py-3">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="text-right font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-6">
          <FingerprintBox hash={done.sha256} chain={done.chain} />
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <button className="btn btn-outline" onClick={() => open(done.dbId, false)}>
            Preview Certificate
          </button>
          <button className="btn btn-primary" onClick={() => open(done.dbId, true)}>
            Download PDF
          </button>
          <Link
            to="/verify/$certificateId"
            params={{ certificateId: done.id }}
            className="btn btn-outline"
          >
            View Verification Page
          </Link>
        </div>
        <Link to="/institution/dashboard" className="btn btn-ghost mt-3 w-full">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title="Issue Certificate"
        subtitle="Fill in the details. A PDF is generated and its SHA-256 fingerprint is stored securely."
      />
      <form onSubmit={submit} className="card grid gap-5 p-6 sm:grid-cols-2 sm:p-8">
        <section
          aria-labelledby="document-review-title"
          className="sm:col-span-2 rounded-lg border p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="document-review-title" className="font-semibold">
                AI-assisted document review
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Read details from a certificate PDF or image before filling this form.
              </p>
            </div>
            <span className="eyebrow">Staff review required</span>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label className="btn btn-outline btn-sm cursor-pointer">
              {analysisLoading ? "Analyzing…" : "Choose certificate file"}
              <input
                className="sr-only"
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp"
                disabled={analysisLoading || reviewLoading}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = "";
                  if (file) void analyzeFile(file);
                }}
              />
            </label>
            {documentFile && (
              <span className="max-w-full break-all text-xs text-muted-foreground">
                {documentFile.name}
              </span>
            )}
            {analysisLoading && <Spinner />}
          </div>
          {analysisLoading && (
            <p className="mt-2 text-xs text-muted-foreground">
              Reading the document. It is not saved or issued.
            </p>
          )}
          {analysisMessage && (
            <p role="status" className="mt-3 rounded-md bg-muted px-3 py-2 text-sm">
              {analysisMessage}
            </p>
          )}
          {analysisMessage &&
            documentFile &&
            !analysisLoading &&
            analysisMessage.toLowerCase().includes("access") && (
              <button
                type="button"
                className="btn btn-ghost btn-sm mt-2"
                onClick={() => void analyzeFile(documentFile, true)}
              >
                Check AI access again
              </button>
            )}
          {extraction && assessment && (
            <div className="mt-5 border-t pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-semibold">Extracted details</h3>
                  <p className="text-xs text-muted-foreground">
                    No confidence percentages are available. Uncertain values are marked for review.
                  </p>
                </div>
                <AssessmentLabel assessment={assessment} />
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {extractionFieldKeys.map((field) => (
                  <label key={field} className="block">
                    <span className="field-label flex flex-wrap items-center gap-2">
                      {extractionLabels[field]}
                      {(extraction.uncertainFields.includes(field) || !extraction[field]) && (
                        <span className="text-xs font-medium text-warning">Needs review</span>
                      )}
                    </span>
                    <input
                      className="field"
                      aria-label={`Extracted ${extractionLabels[field]}`}
                      value={extraction[field] ?? ""}
                      maxLength={field === "issueDate" ? 100 : 200}
                      onChange={(event) => updateExtractedField(field, event.target.value)}
                    />
                  </label>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                The extracted Certificate ID is for comparison only. New IDs are generated when
                staff issue a record.
              </p>
              <div className="mt-4 space-y-2" aria-live="polite">
                {assessment.findings.length ? (
                  assessment.findings.map((finding, index) => (
                    <p
                      key={`${finding.field}-${index}`}
                      className={`rounded-md px-3 py-2 text-sm ${finding.kind === "mismatch" ? "bg-destructive-soft text-destructive" : "bg-warning-soft text-warning"}`}
                    >
                      {finding.message}
                    </p>
                  ))
                ) : (
                  <p className="rounded-md bg-success-soft px-3 py-2 text-sm text-success">
                    No issue detected in the reviewed fields. This is not an authenticity decision.
                  </p>
                )}
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={reviewLoading || analysisLoading}
                  onClick={() => void recheckExtraction()}
                >
                  {reviewLoading ? (
                    <>
                      <Spinner /> Rechecking…
                    </>
                  ) : (
                    "Recheck edited details"
                  )}
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!assessmentFresh || assessment.status === "information_mismatch"}
                  onClick={useReviewedDetails}
                >
                  Use reviewed details
                </button>
              </div>
              {!assessmentFresh && (
                <p className="mt-2 text-xs text-warning">
                  Recheck the edited fields before using them.
                </p>
              )}
            </div>
          )}
        </section>
        <div className="sm:col-span-2">
          <label htmlFor="pick" className="field-label">
            Select student
          </label>
          <select
            id="pick"
            className="field"
            required
            value={selId ?? ""}
            onChange={(e) => setSelId(e.target.value || undefined)}
          >
            <option value="">— Choose a student —</option>
            {students.map((s) => (
              <option key={s.dbId} value={s.id}>
                {s.name} ({s.id})
              </option>
            ))}
          </select>
          {!students.length && (
            <p className="mt-2 text-sm text-muted-foreground">
              Add a student first on the Students page.
            </p>
          )}
        </div>
        <div>
          <span className="field-label">Student ID</span>
          <p className="field flex items-center bg-muted mono text-sm">{sel?.id ?? "—"}</p>
        </div>
        <Field
          label="Course"
          id="course"
          required
          value={courseValue}
          onChange={(event) => setCourseValue(event.target.value)}
        />
        <div>
          <span className="field-label">Institution</span>
          <p className="field flex items-center bg-muted text-sm">{user?.institution}</p>
        </div>
        <div>
          <label htmlFor="type" className="field-label">
            Certificate Type
          </label>
          <select
            id="type"
            name="type"
            className="field"
            required
            value={typeValue}
            onChange={(event) => setTypeValue(event.target.value)}
          >
            {TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <Field
          label="Issue Date"
          id="issueDate"
          type="date"
          required
          value={issueDateValue}
          onChange={(event) => setIssueDateValue(event.target.value)}
        />
        <Field label="Expiry Date (optional)" id="expiryDate" type="date" />
        <div>
          <span className="field-label">Student Name</span>
          <p className="field flex items-center bg-muted text-sm">{sel?.name ?? "—"}</p>
        </div>
        <Field
          label="Grade or Achievement (optional)"
          id="grade"
          maxLength={100}
          placeholder="e.g. First Class with Distinction"
        />
        <div className="sm:col-span-2">
          <label htmlFor="description" className="field-label">
            Description (optional)
          </label>
          <textarea
            id="description"
            name="description"
            maxLength={500}
            rows={3}
            className="field py-2"
            placeholder="Short description shown on the certificate"
          />
        </div>
        <div className="sm:col-span-2">
          <FormError msg={error} />
        </div>
        <div className="flex items-end">
          <button className="btn btn-primary w-full" disabled={loading}>
            {loading ? (
              <>
                <Spinner /> Generating PDF & fingerprint...
              </>
            ) : (
              "Generate Certificate"
            )}
          </button>
        </div>
      </form>
    </>
  );
}

function AssessmentLabel({ assessment }: { assessment: CertificateAssessment }) {
  const labels: Record<CertificateAssessment["status"], string> = {
    no_issue_detected: "No issue detected",
    needs_manual_review: "Needs manual review",
    information_mismatch: "Information mismatch",
    unable_to_analyze: "Unable to analyze",
  };
  const tone =
    assessment.status === "no_issue_detected"
      ? "bg-success-soft text-success"
      : assessment.status === "information_mismatch"
        ? "bg-destructive-soft text-destructive"
        : "bg-warning-soft text-warning";
  return (
    <span className={`rounded-md px-2 py-1 text-xs font-semibold ${tone}`}>
      {labels[assessment.status]}
    </span>
  );
}
