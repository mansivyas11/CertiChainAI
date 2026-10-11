import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { z } from "zod";
import { PageHeader, Protected } from "@/components/app-shell";
import { Field, FormError } from "@/components/auth-layout";
import { toast } from "sonner";
import { Spinner, StatusBadge } from "@/components/brand";
import { useApp } from "@/lib/app-store";
import type { Certificate } from "@/lib/mock-data";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/institution/certificates/new")({
  validateSearch: z.object({ student: z.string().optional() }),
  head: () => seo("Issue Certificate", "Generate a new verifiable certificate for a student."),
  component: () => <Protected role="INSTITUTION"><Issue /></Protected>,
});

const TYPES = ["Degree Certificate", "Diploma", "Course Completion", "Certificate of Merit", "Internship Certificate"];

function Issue() {
  const { students, issueCertificate, user } = useApp();
  const { student } = Route.useSearch();
  const [selId, setSelId] = useState<string | undefined>(student);
  const sel = students.find((s) => s.id === selId);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<Certificate | null>(null);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as unknown as Record<"course"|"type"|"issueDate"|"expiryDate", string>;
    if (!sel) { setError("Please select a student."); return; }
    if (f.expiryDate && f.expiryDate < f.issueDate) { setError("Expiry date must be after the issue date."); return; }
    setError(null); setLoading(true);
    const cert = await issueCertificate({ studentDbId: sel.dbId, course: f.course, type: f.type, issueDate: f.issueDate, expiryDate: f.expiryDate || undefined });
    setLoading(false);
    if (typeof cert === "string") { setError(cert); return; }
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
          {[["Certificate ID", <span className="mono">{done.id}</span>], ["Student Name", done.studentName], ["Course", done.course], ["Institution", done.institution], ["Issue Date", done.issueDate], ["Status", <StatusBadge status={done.status} />]].map(([k, v], i) => (
            <div key={i} className="flex items-center justify-between gap-4 px-4 py-3"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-semibold">{v}</dd></div>
          ))}
        </dl>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link to="/verify/$certificateId" params={{ certificateId: done.id }} className="btn btn-primary flex-1">View Certificate</Link>
          <Link to="/institution/dashboard" className="btn btn-outline flex-1">Return to Dashboard</Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <PageHeader title="Issue Certificate" subtitle="Fill in the details. A unique public certificate ID is generated automatically." />
      <form onSubmit={submit} className="card grid gap-5 p-6 sm:grid-cols-2 sm:p-8">
        <div className="sm:col-span-2">
          <label htmlFor="pick" className="field-label">Select student</label>
          <select id="pick" className="field" required value={selId ?? ""} onChange={(e) => setSelId(e.target.value || undefined)}>
            <option value="">— Choose a student —</option>
            {students.map((s) => <option key={s.dbId} value={s.id}>{s.name} ({s.id})</option>)}
          </select>
          {!students.length && <p className="mt-2 text-sm text-muted-foreground">Add a student first on the Students page.</p>}
        </div>
        <div><span className="field-label">Student ID</span><p className="field flex items-center bg-muted mono text-sm">{sel?.id ?? "—"}</p></div>
        <Field key={`c${selId}`} label="Course" id="course" required defaultValue={sel?.course} />
        <div><span className="field-label">Institution</span><p className="field flex items-center bg-muted text-sm">{user?.institution}</p></div>
        <div>
          <label htmlFor="type" className="field-label">Certificate Type</label>
          <select id="type" name="type" className="field" required>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
        </div>
        <Field label="Issue Date" id="issueDate" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
        <Field label="Expiry Date (optional)" id="expiryDate" type="date" />
        <div className="sm:col-span-2"><FormError msg={error} /></div>
        <div className="flex items-end">
          <button className="btn btn-primary w-full" disabled={loading}>{loading ? <><Spinner /> Generating certificate...</> : "Generate Certificate"}</button>
        </div>
      </form>
    </>
  );
}
