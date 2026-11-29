<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

<!-- LOVABLE:END -->

- Generate shared certificate links through the canonical public-origin helper so QR codes never point at an editor preview.
- Keep QR camera code dynamically imported in its own client component so browser-only scanning never executes during SSR.
- Persist and atomically claim blockchain attempts before submission; recheck existing transaction IDs rather than issuing duplicate proofs.
- Keep blockchain state changes in a server-only helper called after institution authorization, and independently validate public proofs against the stored issuer and exact note.
- Keep AI prompts, providers, and access-denial state server-only; require institution authorization before certificate comparisons, and never let AI issue or authenticate a certificate.
