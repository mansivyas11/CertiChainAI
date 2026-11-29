// Server-only: anchors certificate fingerprints on Algorand TestNet.
import algosdk from "algosdk";

const DEFAULT_ALGOD = "https://testnet-api.algonode.cloud";
const DEFAULT_INDEXER = "https://testnet-idx.algonode.cloud";
export const NETWORK = "algorand-testnet";

export function proofNote(code: string, sha256: string) {
  return JSON.stringify({ app: "CertiChain AI", v: 1, code, sha256 });
}

function algod() {
  return new algosdk.Algodv2(
    process.env["ALGORAND_ALGOD_TOKEN"] ?? "",
    process.env["ALGORAND_ALGOD_URL"] || DEFAULT_ALGOD,
    "",
  );
}

export type AnchorUpdate = {
  blockchain_status: "PENDING" | "CONFIRMED" | "FAILED" | "NOT_CONFIGURED";
  blockchain_network?: string;
  blockchain_tx_id?: string;
  blockchain_sender?: string;
  blockchain_confirmed_round?: number;
  blockchain_anchored_at?: string;
  blockchain_error?: string | null;
};

/** Persists the deterministic tx id before broadcasting so retries never double-submit. */
export async function anchorFingerprint(
  code: string,
  sha256: string,
  onSubmitted: (u: AnchorUpdate) => Promise<void>,
): Promise<AnchorUpdate> {
  const mnemonic = process.env["ALGORAND_ISSUER_MNEMONIC"];
  if (!mnemonic) return { blockchain_status: "NOT_CONFIGURED", blockchain_error: null };
  let acct: algosdk.Account;
  try {
    acct = algosdk.mnemonicToSecretKey(mnemonic.trim());
  } catch {
    return { blockchain_status: "FAILED", blockchain_error: "Issuer wallet is misconfigured." };
  }
  const sender = acct.addr.toString();
  const client = algod();
  let txId: string | undefined;
  try {
    const info = await client.accountInformation(sender).do();
    if (BigInt(info.amount) < 101_000n)
      return {
        blockchain_status: "FAILED",
        blockchain_sender: sender,
        blockchain_error: "Issuer wallet has insufficient TestNet ALGO.",
      };
    const params = await client.getTransactionParams().do();
    const txn = algosdk.makePaymentTxnWithSuggestedParamsFromObject({
      sender,
      receiver: sender,
      amount: 0,
      note: new TextEncoder().encode(proofNote(code, sha256)),
      suggestedParams: params,
    });
    txId = txn.txID();
    await onSubmitted({
      blockchain_status: "PENDING",
      blockchain_network: NETWORK,
      blockchain_tx_id: txId,
      blockchain_sender: sender,
      blockchain_error: null,
    });
    await client.sendRawTransaction(txn.signTxn(acct.sk)).do();
  } catch (e) {
    console.error("Algorand submission failed");
    if (txId)
      return {
        blockchain_status: "PENDING",
        blockchain_error:
          "Submission outcome is uncertain; recheck this transaction before retrying.",
      };
    return {
      blockchain_status: "FAILED",
      blockchain_sender: sender,
      blockchain_error: "Algorand network error while submitting.",
    };
  }
  if (!txId)
    return { blockchain_status: "FAILED", blockchain_error: "Transaction could not be prepared." };
  return confirm(txId);
}

/** Waits for (or re-checks) confirmation of an already-submitted transaction. Never resubmits. */
export async function confirm(txId: string): Promise<AnchorUpdate> {
  try {
    const res = await algosdk.waitForConfirmation(algod(), txId, 10);
    return {
      blockchain_status: "CONFIRMED",
      blockchain_confirmed_round: Number(res.confirmedRound),
      blockchain_anchored_at: new Date().toISOString(),
      blockchain_error: null,
    };
  } catch (e) {
    console.error("Algorand confirmation not available yet");
    return { blockchain_status: "PENDING", blockchain_error: null };
  }
}

/** Reads the transaction back from the public indexer and checks its note matches the stored proof. */
export async function readOnChain(
  txId: string,
  code: string,
  sha256: string,
  sender: string | null,
) {
  try {
    const r = await fetch(
      `${process.env["ALGORAND_INDEXER_URL"] || DEFAULT_INDEXER}/v2/transactions/${encodeURIComponent(txId)}`,
      { signal: AbortSignal.timeout(8000) },
    );
    if (!r.ok) return { onChain: false, matches: false };
    const j = (await r.json()) as {
      transaction?: {
        id?: string;
        sender?: string;
        note?: string;
        "tx-type"?: string;
        "confirmed-round"?: number;
        "payment-transaction"?: { receiver?: string; amount?: number };
      };
    };
    const tx = j.transaction;
    if (!tx || !tx["confirmed-round"]) return { onChain: false, matches: false };
    const note = tx.note ? atob(tx.note) : "";
    return {
      onChain: true,
      matches:
        tx.id === txId &&
        !!sender &&
        tx.sender === sender &&
        tx["tx-type"] === "pay" &&
        tx["payment-transaction"]?.receiver === sender &&
        tx["payment-transaction"]?.amount === 0 &&
        note === proofNote(code, sha256),
      round: tx["confirmed-round"],
    };
  } catch {
    return { onChain: false, matches: false };
  }
}
