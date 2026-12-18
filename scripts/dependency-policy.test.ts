import { expect, it } from "vitest";
import { verifyAudit } from "./check-dependencies.mts";

const now = new Date("2026-12-17T00:00:00Z");
const audit = (vulnerabilities: Record<string, unknown>) =>
  ({ vulnerabilities }) as Parameters<typeof verifyAudit>[0];

it("reports moderate advisories without blocking", () => {
  expect(
    verifyAudit(
      audit({
        glob: { severity: "moderate", via: [], nodes: ["node_modules/glob"] },
      }),
      now,
    ),
  ).toEqual(["glob"]);
});

it("blocks high and critical advisories without an exception", () => {
  for (const severity of ["high", "critical"])
    expect(() =>
      verifyAudit(
        audit({ ws: { severity, via: [], nodes: ["node_modules/ws"] } }),
        now,
      ),
    ).toThrow("Unapproved dependency advisory: ws");
});

it("blocks advisories with an unknown severity", () => {
  expect(() =>
    verifyAudit(audit({ ws: { via: [], nodes: ["node_modules/ws"] } }), now),
  ).toThrow("Unapproved");
});

it("allows a reviewed exception until it expires and only for its copies", () => {
  const tar = { severity: "high", via: [], nodes: ["node_modules/tar"] };
  expect(verifyAudit(audit({ tar }), now)).toEqual(["tar"]);
  expect(() =>
    verifyAudit(audit({ tar }), new Date("2027-02-01T00:00:00Z")),
  ).toThrow("Unapproved");
  expect(() =>
    verifyAudit(
      audit({
        tar: {
          ...tar,
          nodes: [...tar.nodes, "node_modules/x/node_modules/tar"],
        },
      }),
      now,
    ),
  ).toThrow("does not cover");
});

it("rejects an audit without a vulnerability graph", () => {
  expect(() => verifyAudit({ error: "registry unavailable" }, now)).toThrow(
    "valid vulnerability graph",
  );
});
