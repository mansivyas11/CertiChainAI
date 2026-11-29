import { describe, expect, it } from "vitest";
import { certificateCodeFromQr, certificateVerificationUrl } from "@/lib/certificate-links";

describe("certificate links", () => {
  it("always uses the published site for printed verification links", () => {
    expect(certificateVerificationUrl("CC-2026-ABC12345")).toBe(
      "https://certichain-ai.lovable.app/verify/CC-2026-ABC12345",
    );
  });
  it("reads an existing preview QR as a certificate ID without navigating to its host", () => {
    expect(certificateCodeFromQr("https://example.test/verify/CC-2026-ABC12345")).toBe(
      "CC-2026-ABC12345",
    );
  });
  it("rejects arbitrary URLs and executable QR contents", () => {
    expect(certificateCodeFromQr("javascript:alert(1)")).toBeNull();
    expect(certificateCodeFromQr("https://example.test/other/CC-2026-ABC12345")).toBeNull();
  });
});
