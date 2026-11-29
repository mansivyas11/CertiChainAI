import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { retryCertificateAnchor } from "@/lib/certichain.functions";
import { useApp } from "@/lib/app-store";

export function AnchorAction({
  dbId,
  status,
  hasPdf,
}: {
  dbId: string;
  status?: string | undefined;
  hasPdf: boolean;
}) {
  const anchor = useServerFn(retryCertificateAnchor);
  const { refresh } = useApp();
  const [busy, setBusy] = useState(false);
  if (!hasPdf || status === "CONFIRMED") return null;
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const result = await anchor({ data: { dbId } });
          if (!result.ok) toast.error(result.error);
          else if (result.status === "CONFIRMED")
            toast.success("Blockchain proof confirmed on Algorand TestNet.");
          else toast.info("Blockchain status: " + result.status.toLowerCase().replaceAll("_", " "));
          await refresh();
        } catch {
          toast.error("Blockchain recording is unavailable. Please try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <Link2 />
      {busy ? "Checking…" : status === "PENDING" ? "Recheck proof" : "Record proof"}
    </Button>
  );
}
