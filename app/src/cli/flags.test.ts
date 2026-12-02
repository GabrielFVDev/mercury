import { describe, expect, test } from "bun:test";
import { wantsHelp } from "./flags.ts";

describe("wantsHelp", () => {
  test("--help alone", () => expect(wantsHelp(["--help"])).toBe(true));
  test("--help after a subcommand", () => expect(wantsHelp(["log", "--help"])).toBe(true));
  test("--help followed by a word still counts", () => expect(wantsHelp(["--help", "log"])).toBe(true));
  test("-h after a subcommand", () => expect(wantsHelp(["log", "-h"])).toBe(true));
  test("regular flags are not a help request", () =>
    expect(wantsHelp(["log", "--summary", "Synthetic run"])).toBe(false));
  test("-h used as a flag value is not a help request", () =>
    expect(wantsHelp(["log", "--summary", "-h"])).toBe(false));
  test("no arguments", () => expect(wantsHelp([])).toBe(false));
});
