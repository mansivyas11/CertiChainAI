import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, Protected } from "@/components/app-shell";
import { Field } from "@/components/auth-layout";
import { useApp } from "@/lib/app-store";
import type { Student } from "@/lib/mock-data";
import { seo } from "@/lib/seo";

export const Route = createFileRoute("/institution/students")({
  head: () => seo("Students", "Manage enrolled students and activate their credential accounts."),
  component: () => (
    <Protected role="INSTITUTION">
      <Students />
    </Protected>
  ),
});

function Students() {
  const { students, certificates, addStudent } = useApp();
  const [open, setOpen] = useState(false);
  const [viewing, setViewing] = useState<Student | null>(null);
  const [q, setQ] = useState("");
  const shown = students.filter((s) =>
    `${s.name} ${s.id} ${s.email} ${s.course}`.toLowerCase().includes(q.toLowerCase()),
  );
  const count = (id: string) => certificates.filter((c) => c.studentId === id).length;

  const [saving, setSaving] = useState(false);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as unknown as Record<
      "id" | "name" | "email" | "course" | "year",
      string
    >;
    if (students.some((s) => s.id.toLowerCase() === f.id.toLowerCase())) {
      toast.error("A student with that ID already exists.");
      return;
    }
    setSaving(true);
    const r = await addStudent({
      code: f.id.trim(),
      name: f.name,
      email: f.email,
      course: f.course,
      year: Number(f.year),
    });
    setSaving(false);
    if (r.error) {
      toast.error(r.error);
      return;
    }
    if (r.warning) toast.warning(r.warning);
    else toast.success(`${f.name} added — an invitation email has been sent.`);
    setOpen(false);
  };

  return (
    <>
      <PageHeader
        title="Students"
        subtitle="Students you add receive an email invitation to activate their CertiChain AI account."
        action={
          <button className="btn btn-primary" onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> Add Student
          </button>
        }
      />
      <input
        aria-label="Search students"
        className="field mb-4"
        placeholder="Search by name, ID, email or course"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {!shown.length && (
        <p className="card p-8 text-center text-muted-foreground">
          {students.length
            ? "No students match your search."
            : "No students yet. Click Add Student to invite your first student."}
        </p>
      )}
      <div className="grid gap-3">
        {shown.map((s) => (
          <div key={s.id} className="card flex flex-col gap-4 p-4 md:flex-row md:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-secondary font-display text-sm font-bold text-primary">
                {s.name
                  .split(" ")
                  .map((n) => n[0])
                  .join("")}
              </span>
              <div className="min-w-0">
                <p className="truncate font-semibold">{s.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  <span className="mono">{s.id}</span> · {s.email}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
              <span className="text-muted-foreground md:w-48 md:truncate">{s.course}</span>
              <span>
                <b>{count(s.id)}</b> <span className="text-muted-foreground">certs</span>
              </span>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${s.status === "Active" ? "bg-success-soft text-success" : "bg-warning-soft text-warning"}`}
              >
                {s.status}
              </span>
            </div>
            <div className="flex gap-2">
              <button className="btn btn-outline btn-sm" onClick={() => setViewing(s)}>
                View
              </button>
              <Link
                to="/institution/certificates/new"
                search={{ student: s.id }}
                className="btn btn-primary btn-sm"
              >
                Issue Certificate
              </Link>
            </div>
          </div>
        ))}
      </div>

      {(open || viewing) && (
        <div
          className="fixed inset-0 z-50 grid place-items-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <button
            aria-label="Close"
            className="absolute inset-0 bg-ink/40"
            onClick={() => {
              setOpen(false);
              setViewing(null);
            }}
          />
          <div className="card relative w-full max-w-lg animate-scale-in p-6">
            <button
              aria-label="Close"
              className="btn btn-ghost btn-sm absolute right-3 top-3"
              onClick={() => {
                setOpen(false);
                setViewing(null);
              }}
            >
              <X className="h-4 w-4" />
            </button>
            {viewing ? (
              <>
                <h2 className="text-xl font-bold">{viewing.name}</h2>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  {[
                    ["Student ID", viewing.id],
                    ["Email", viewing.email],
                    ["Course", viewing.course],
                    ["Enrollment Year", viewing.year],
                    ["Certificates", count(viewing.id)],
                    ["Account", viewing.status === "Active" ? "Activated" : "Invitation sent"],
                  ].map(([k, v]) => (
                    <div key={k as string}>
                      <dt className="text-muted-foreground">{k}</dt>
                      <dd className="font-semibold break-words">{v}</dd>
                    </div>
                  ))}
                </dl>
              </>
            ) : (
              <>
                <h2 className="text-xl font-bold">Add Student</h2>
                <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Field label="Student Name" id="name" required />
                  </div>
                  <Field label="Student ID" id="id" required placeholder="STU-2025-010" />
                  <Field label="Email" id="email" type="email" required />
                  <Field label="Course" id="course" required />
                  <Field
                    label="Enrollment Year"
                    id="year"
                    type="number"
                    min={2000}
                    max={2100}
                    defaultValue={new Date().getFullYear()}
                    required
                  />
                  <button className="btn btn-primary sm:col-span-2" disabled={saving}>
                    {saving ? "Adding student..." : "Add Student & Send Invite"}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
