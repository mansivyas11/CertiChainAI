import { describe, expect, it } from "vitest";
import { certificatePublicStatus } from "@/lib/certificate-status";

describe("public certificate status", () => {
  it("prioritizes revocation over the expiry date", () => {
    expect(certificatePublicStatus("revoked", "2020-01-01", "2026-01-01")).toBe("REVOKED");
  });

  it("marks an active record past its expiry date as expired", () => {
    expect(certificatePublicStatus("active", "2025-12-31", "2026-01-01")).toBe("EXPIRED");
  });

  it("keeps an active record valid through its expiry date", () => {
    expect(certificatePublicStatus("active", "2026-01-01", "2026-01-01")).toBe("ACTIVE");
  });
});
