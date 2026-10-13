import { Sparkles, ScanEye, Link2, Fingerprint } from "lucide-react";

const ITEMS = [
  { icon: Sparkles, t: "AI certificate extraction" },
  { icon: ScanEye, t: "AI-assisted anomaly detection" },
  { icon: Link2, t: "Algorand blockchain proof" },
  { icon: Fingerprint, t: "Blockchain proof of PDF fingerprint" },
];

export function ComingSoon() {
  return (
    <section className="card p-5">
      <h2 className="font-bold">Upcoming integrations</h2>
      <p className="mt-1 text-xs text-muted-foreground">These are planned and not active yet.</p>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {ITEMS.map(({ icon: Icon, t }) => (
          <li key={t} className="flex items-center gap-3 rounded-xl border border-dashed p-3 text-sm">
            <Icon className="h-4 w-4 text-muted-foreground" /><span className="flex-1">{t}</span>
            <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[10px] font-bold text-warning">COMING SOON</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
