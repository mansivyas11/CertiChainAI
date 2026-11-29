import { Link } from "@tanstack/react-router";
import { Download, Share2, ShieldCheck, Award } from "lucide-react";
import { toast } from "sonner";
import { useApp, verifyUrl } from "@/lib/app-store";
import type { Certificate } from "@/lib/mock-data";
import { StatusBadge } from "./brand";

export async function shareCert(id: string) {
  try {
    await navigator.clipboard.writeText(verifyUrl(id));
    toast.success("Verification link copied.");
  } catch {
    toast.error("Couldn't copy the link. Please try again.");
  }
}

export function CertCard({ c }: { c: Certificate }) {
  const { openFile } = useApp();
  return (
    <article className="card flex flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent text-accent-foreground">
          <Award className="h-5 w-5" />
        </span>
        <StatusBadge status={c.status} />
      </div>
      <h3 className="mt-4 text-lg font-bold">{c.type}</h3>
      <p className="text-sm font-medium">{c.course}</p>
      <p className="mt-1 text-sm text-muted-foreground">{c.institution}</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Issued {c.issueDate} · <span className="mono">{c.id}</span>
      </p>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Link
          to="/student/certificates/$certificateId"
          params={{ certificateId: c.id }}
          className="btn btn-primary btn-sm col-span-2"
        >
          View Certificate
        </Link>
        <Link
          to="/verify/$certificateId"
          params={{ certificateId: c.id }}
          className="btn btn-outline btn-sm"
        >
          <ShieldCheck className="h-4 w-4" /> Verify
        </Link>
        <button className="btn btn-outline btn-sm" onClick={() => shareCert(c.id)}>
          <Share2 className="h-4 w-4" /> Share
        </button>
        <button
          className="btn btn-ghost btn-sm col-span-2"
          disabled={!c.sha256}
          onClick={async () => {
            const e = await openFile(c.dbId, true);
            if (e) toast.error(e);
          }}
        >
          <Download className="h-4 w-4" /> Download PDF
        </button>
      </div>
    </article>
  );
}
