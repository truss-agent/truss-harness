import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

interface Advisory {
  url: string;
  range: string;
}
interface Vulnerability {
  severity?: "info" | "low" | "moderate" | "high" | "critical";
  via: (string | Advisory)[];
  nodes: string[];
}
interface Audit {
  vulnerabilities?: Record<string, Vulnerability>;
  error?: unknown;
}

const blocking = new Set(["high", "critical"]);

// Reviewed exceptions for blocking advisories. Each needs an owner, a reason,
// and an expiry; an expired exception blocks again.
// tar: only reached through build tooling (node-gyp via @electron/rebuild, and
// @expo/cli), never with untrusted archives. The fix requires tar 8, which
// those tools do not support yet. Owner: @jrh89.
export const exceptions: Record<string, { expires: string; nodes: string[] }> =
  {
    tar: { expires: "2027-02-01T00:00:00Z", nodes: ["node_modules/tar"] },
  };

/**
 * Throws on any high or critical advisory without a current exception.
 * Returns the non-blocking (moderate/low) advisories so they stay visible.
 */
export function verifyAudit(audit: Audit, now = new Date()): string[] {
  if (audit.error || !audit.vulnerabilities)
    throw new Error(
      "Dependency audit did not return a valid vulnerability graph",
    );
  const reported: string[] = [];
  for (const [name, vulnerability] of Object.entries(audit.vulnerabilities)) {
    if (!vulnerability.severity || blocking.has(vulnerability.severity)) {
      const exception = exceptions[name];
      if (!exception || now >= new Date(exception.expires))
        throw new Error(`Unapproved dependency advisory: ${name}`);
      if (vulnerability.nodes.some((node) => !exception.nodes.includes(node)))
        throw new Error(
          `Exception for ${name} does not cover ${vulnerability.nodes.join(", ")}`,
        );
    }
    reported.push(name);
  }
  return reported.sort();
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const result = spawnSync(
    process.platform === "win32" ? "npm.cmd" : "npm",
    ["audit", "--json"],
    { encoding: "utf8", shell: process.platform === "win32" },
  );
  if (result.error) throw result.error;
  const audit: Audit = JSON.parse(result.stdout);
  const unresolved = verifyAudit(audit);
  console.log(JSON.stringify(audit, null, 2));
  console.log(
    unresolved.length
      ? `Non-blocking or excepted advisories (review on dependency updates): ${unresolved.join(", ")}`
      : "No dependency advisories reported.",
  );
}
