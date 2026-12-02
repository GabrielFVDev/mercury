/**
 * End-to-end tests for the write CLI: a help request or a malformed call must
 * never write a row. Each test runs the real entry point in a subprocess
 * against a throwaway MERCURY_HOME, then inspects that directory's database.
 *
 * All values below are synthetic fixtures.
 */
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CLI = join(import.meta.dir, "index.ts");

let home: string;

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), "mercury-cli-test-"));
});

afterEach(() => {
  rmSync(home, { recursive: true, force: true });
});

function run(...args: string[]): { code: number | null; out: string; err: string } {
  const proc = Bun.spawnSync([process.execPath, CLI, ...args], {
    env: { ...process.env, MERCURY_HOME: home, MERCURY_NO_UPDATE_CHECK: "1" },
    stdout: "pipe",
    stderr: "pipe",
  });
  return { code: proc.exitCode, out: proc.stdout.toString(), err: proc.stderr.toString() };
}

function rows(table: string): number {
  const file = join(home, "mercury.db");
  if (!existsSync(file)) return 0;
  const d = new Database(file, { readonly: true });
  const { n } = d.query(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number };
  d.close();
  return n;
}

describe("--help after a command prints the help and writes nothing", () => {
  const cases: [string, string[], string][] = [
    ["activity --help", ["activity", "--help"], "activity_log"],
    ["activity log --help", ["activity", "log", "--help"], "activity_log"],
    ["activity log -h", ["activity", "log", "-h"], "activity_log"],
    ["metric --help", ["metric", "--help"], "profile_metrics"],
    ["metric record --help", ["metric", "record", "--help"], "profile_metrics"],
    ["score record --help", ["score", "record", "--help"], "profile_metrics"],
    ["job save --help", ["job", "save", "--help"], "jobs"],
  ];
  for (const [name, args, table] of cases) {
    test(name, () => {
      const r = run(...args);
      expect(r.code).toBe(0);
      expect(r.out).toContain("Usage:");
      expect(rows(table)).toBe(0);
    });
  }
});

describe("activity", () => {
  test("without the `log` subcommand fails and writes nothing", () => {
    const r = run("activity", "--summary", "Synthetic run");
    expect(r.code).toBe(1);
    expect(r.err).toContain("unknown activity subcommand");
    expect(rows("activity_log")).toBe(0);
  });

  test("`log` without --summary fails and writes nothing", () => {
    const r = run("activity", "log", "--skill", "job-scout");
    expect(r.code).toBe(1);
    expect(r.err).toContain("--summary");
    expect(rows("activity_log")).toBe(0);
  });

  test("`log --summary` writes exactly one row", () => {
    const r = run("activity", "log", "--skill", "job-scout", "--summary", "Scouted 2 roles at Acme Corp");
    expect(r.code).toBe(0);
    expect(rows("activity_log")).toBe(1);
  });
});

describe("metric", () => {
  test("without the `record` subcommand fails and writes nothing", () => {
    const r = run("metric", "--profile-views", "10");
    expect(r.code).toBe(1);
    expect(r.err).toContain("unknown metric subcommand");
    expect(rows("profile_metrics")).toBe(0);
  });

  test("`record` writes exactly one row", () => {
    const r = run("metric", "record", "--profile-views", "10", "--search-appearances", "3");
    expect(r.code).toBe(0);
    expect(rows("profile_metrics")).toBe(1);
  });
});

describe("score", () => {
  test("without the `record` subcommand fails and writes nothing", () => {
    const r = run("score", "--value", "50");
    expect(r.code).toBe(1);
    expect(r.err).toContain("unknown score subcommand");
    expect(rows("profile_metrics")).toBe(0);
  });

  test("`record --value` writes exactly one row", () => {
    const r = run("score", "record", "--value", "50");
    expect(r.code).toBe(0);
    expect(rows("profile_metrics")).toBe(1);
  });
});
