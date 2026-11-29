import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { anchorFingerprint, confirm, NETWORK, type AnchorUpdate } from "./algorand.server";

/** Called only after institution authorization, or immediately after authorized issuance. */
export async function anchorCertificate(dbId: string) {
  const { data: c, error } = await supabaseAdmin
    .from("certificates")
    .select("certificate_code, pdf_sha256, blockchain_status, blockchain_tx_id")
    .eq("id", dbId)
    .single();
  if (error || !c?.pdf_sha256)
    return {
      ok: false as const,
      error: "The original certificate PDF is required before blockchain recording.",
    };
  const save = async (update: AnchorUpdate) => {
    const { error: saveError } = await supabaseAdmin
      .from("certificates")
      .update(update)
      .eq("id", dbId);
    if (saveError) throw new Error("Could not persist blockchain state");
  };
  if (c.blockchain_status === "CONFIRMED") return { ok: true as const, status: "CONFIRMED" };
  if (c.blockchain_tx_id) {
    const update = await confirm(c.blockchain_tx_id);
    await save(update);
    return { ok: true as const, status: update.blockchain_status };
  }
  if (!process.env["ALGORAND_ISSUER_MNEMONIC"])
    return {
      ok: false as const,
      error: "A funded Algorand TestNet issuer wallet has not been configured yet.",
    };
  // Compare-and-set prevents concurrent requests from signing two different transactions.
  const { data: claimed, error: claimError } = await supabaseAdmin
    .from("certificates")
    .update({ blockchain_status: "PENDING", blockchain_network: NETWORK, blockchain_error: null })
    .eq("id", dbId)
    .in("blockchain_status", ["NOT_CONFIGURED", "FAILED"])
    .is("blockchain_tx_id", null)
    .select("id")
    .maybeSingle();
  if (claimError || !claimed)
    return {
      ok: false as const,
      error: "Blockchain recording is already in progress. Recheck in a moment.",
    };
  const update = await anchorFingerprint(c.certificate_code, c.pdf_sha256, save);
  await save(update);
  return { ok: true as const, status: update.blockchain_status };
}
