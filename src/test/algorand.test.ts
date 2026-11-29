// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { anchorFingerprint, proofNote, readOnChain } from "@/lib/algorand.server";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
describe("Algorand proof", () => {
  it("does not pretend to anchor without an issuer wallet", async () => {
    vi.stubEnv("ALGORAND_ISSUER_MNEMONIC", "");
    const save = vi.fn();
    expect(
      (await anchorFingerprint("CC-2026-ABC12345", "a".repeat(64), save)).blockchain_status,
    ).toBe("NOT_CONFIGURED");
    expect(save).not.toHaveBeenCalled();
  });
  it("requires the issuer and exact fingerprint in a confirmed self-payment", async () => {
    const code = "CC-2026-ABC12345",
      hash = "a".repeat(64);
    const transaction = {
      id: "TX",
      sender: "ISSUER",
      "tx-type": "pay",
      "confirmed-round": 12,
      "payment-transaction": { receiver: "ISSUER", amount: 0 },
      note: btoa(proofNote(code, hash)),
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ transaction }))),
    );
    expect((await readOnChain("TX", code, hash, "ISSUER")).matches).toBe(true);
    expect((await readOnChain("TX", code, "b".repeat(64), "ISSUER")).matches).toBe(false);
    expect((await readOnChain("TX", code, hash, "OTHER")).matches).toBe(false);
  });
});
