import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { z } from "zod";
import { PageHeader, Protected } from "@/components/app-shell";
import { Field } from "@/components/auth-layout";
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
  const initial = students.find((s) => s.id === student);
  const [sel, setSel] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<Certificate | null>(null);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as unknown as Record<"studentName"|"studentId"|"course"|"institution"|"type"|"issueDate"|"expiryDate", string>;
    setLoading(true);
    const cert = await issueCertificate({
      studentName: f.studentName, studentId: f.studentId, course: f.course, institution: f.institution,
      type: f.type, issueDate: f.issueDate, expiryDate: f.expiryDate || undefined,
    });
    setLoading(false); setDone(cert);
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
      <PageHeader title="Issue Certificate" subtitle="Fill in the details. A digital fingerprint is generated automatically." />
      <form onSubmit={submit} className="card grid gap-5 p-6 sm:grid-cols-2 sm:p-8">
        <div className="sm:col-span-2">
          <label htmlFor="pick" className="field-label">Choose an existing student (optional)</label>
          <select id="pick" className="field" value={sel?.id ?? ""} onChange={(e) => setSel(students.find((s) => s.id === e.target.value))}>
            <option value="">— Enter manually —</option>
            {students.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.id})</option>)}
          </select>
        </div>
        <Field key={`n${sel?.id}`} label="Student Name" id="studentName" required defaultValue={sel?.name} />
        <Field key={`i${sel?.id}`} label="Student ID" id="studentId" required defaultValue={sel?.id} />
        <Field key={`c${sel?.id}`} label="Course" id="course" required defaultValue={sel?.course} />
        <Field label="Institution" id="institution" required defaultValue={user?.institution} />
        <div>
          <label htmlFor="type" className="field-label">Certificate Type</label>
          <select id="type" name="type" className="field" required>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>
        </div>
        <Field label="Issue Date" id="issueDate" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
        <Field label="Expiry Date (optional)" id="expiryDate" type="date" />
        <div className="flex items-end">
          <button className="btn btn-primary w-full" disabled={loading}>{loading ? <><Spinner /> Generating certificate...</> : "Generate Certificate"}</button>
        </div>
      </form>
    </>
  );
}
