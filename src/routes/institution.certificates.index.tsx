import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, Protected } from "@/components/app-shell";
import { StatusBadge } from "@/components/brand";
import { useApp } from "@/lib/app-store";
import { seo } from "@/lib/seo";
import { AnchorAction } from "@/components/anchor-action";

export const Route = createFileRoute("/institution/certificates/")({
  head: () => seo("Certificates", "All certificates issued by your institution."),
  component: () => (
    <Protected role="INSTITUTION">
      <Certs />
    </Protected>
  ),
});

function Certs() {
  const { certificates: all, revoke, openFile } = useApp();
  const [q, setQ] = useState("");
  const certificates = all.filter((c) =>
    `${c.id} ${c.studentName} ${c.course} ${c.institution}`.toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <>
      <PageHeader
        title="Certificates"
        subtitle={`${all.length} records`}
        action={
          <Link to="/institution/certificates/new" className="btn btn-primary">
            <Plus className="h-4 w-4" /> Issue Certificate
          </Link>
        }
      />
      <input
        aria-label="Search certificates"
        className="field mb-4"
        placeholder="Search by certificate ID, student, course or institution"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {!certificates.length && (
        <p className="card p-8 text-center text-muted-foreground">
          {all.length ? "No certificates match your search." : "No certificates issued yet."}
        </p>
      )}
      <div className="card hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left text-xs uppercase tracking-wider text-muted-foreground">
            <tr>
              {[
                "Certificate ID",
                "Student",
                "Course",
                "Institution",
                "Issue Date",
                "Status",
                "Actions",
              ].map((h) => (
                <th key={h} className="px-4 py-3 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {certificates.map((c) => (
              <tr key={c.id}>
                <td className="mono px-4 py-3 text-xs">{c.id}</td>
                <td className="px-4 py-3 font-semibold">{c.studentName}</td>
                <td className="px-4 py-3 text-muted-foreground">{c.course}</td>
                <td className="px-4 py-3 text-muted-foreground">{c.institution}</td>
                <td className="px-4 py-3 text-muted-foreground">{c.issueDate}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={c.status} />
                </td>
                <td className="px-4 py-3">
                  <Actions
                    id={c.id}
                    dbId={c.dbId}
                    status={c.status}
                    revoke={revoke}
                    hasPdf={!!c.sha256}
                    openFile={openFile}
                  />
                  <div className="mt-2">
                    <AnchorAction dbId={c.dbId} status={c.chain?.status} hasPdf={!!c.sha256} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="grid gap-3 md:hidden">
        {certificates.map((c) => (
          <div key={c.id} className="card p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="mono text-xs">{c.id}</span>
              <StatusBadge status={c.status} />
            </div>
            <p className="mt-3 font-semibold">{c.studentName}</p>
            <p className="text-sm text-muted-foreground">
              {c.course} · {c.issueDate}
            </p>
            <div className="mt-4">
              <Actions
                id={c.id}
                dbId={c.dbId}
                status={c.status}
                revoke={revoke}
                hasPdf={!!c.sha256}
                openFile={openFile}
              />
              <div className="mt-2">
                <AnchorAction dbId={c.dbId} status={c.chain?.status} hasPdf={!!c.sha256} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function Actions({
  id,
  dbId,
  status,
  revoke,
  hasPdf,
  openFile,
}: {
  id: string;
  dbId: string;
  status: string;
  revoke: (dbId: string) => Promise<string | null>;
  hasPdf: boolean;
  openFile: (dbId: string, dl: boolean) => Promise<string | null>;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        className="btn btn-outline btn-sm"
        disabled={!hasPdf}
        onClick={async () => {
          const e = await openFile(dbId, true);
          if (e) toast.error(e);
        }}
      >
        PDF
      </button>
      <Link
        to="/verify/$certificateId"
        params={{ certificateId: id }}
        className="btn btn-outline btn-sm"
      >
        Verify
      </Link>
      <button
        className="btn btn-danger btn-sm"
        disabled={status === "REVOKED"}
        onClick={async () => {
          if (!confirm(`Revoke ${id}? This cannot be undone.`)) return;
          const err = await revoke(dbId);
          if (err) toast.error(err);
          else toast("Certificate revoked.");
        }}
      >
        Revoke
      </button>
    </div>
  );
}
