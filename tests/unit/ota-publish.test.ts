import { describe, expect, it } from "vitest";
import {
  buildEasUpdateArgs,
  buildExpoExportArgs,
  parseOtaArgs,
  resolveLatestRuntime,
} from "../../scripts/ota-publish";

describe("ota-publish CLI helpers", () => {
  it("parses message and defaults to production branch", () => {
    expect(parseOtaArgs(["--message", "Fix timetable"])).toEqual({
      message: "Fix timetable",
      branch: "production",
      sourceMaps: false,
      clearCache: false,
      dryRun: false,
      outputJson: undefined,
    });
  });

  it("requires --message unless --dry-run is passed", () => {
    expect(() => parseOtaArgs([])).toThrow(/--message is required/);
    const dryRun = parseOtaArgs(["--dry-run"]);
    expect(dryRun).not.toBe("help");
    if (dryRun !== "help") {
      expect(dryRun.dryRun).toBe(true);
      expect(dryRun.message).toBe("dry-run");
    }
  });

  it("refuses an older runtime without a source recipe", () => {
    expect(() => parseOtaArgs(["-m", "Fix", "--runtime", "1.4.0"])).toThrow(/No older runtime recipe/);
  });

  it("resolves the latest Play Store SDK 58 runtime", () => {
    expect(resolveLatestRuntime("1.5.1")).toBe("1.5.1-sdk58-widgets-pdf-v1");
  });

  it("strips Hermes debug info on export while keeping EAS source-map upload opt-in", () => {
    const exportArgs = buildExpoExportArgs({
      outputDir: "/tmp/out",
      clearCache: false,
      maxWorkers: 16,
    });
    expect(exportArgs).toEqual([
      "export",
      "--platform",
      "android",
      "--output-dir",
      "/tmp/out",
      "--source-maps",
      "--dump-assetmap",
      "--max-workers",
      "16",
    ]);

    const easArgs = buildEasUpdateArgs({
      branch: "production",
      message: "Ship fix",
      inputDir: "/tmp/out",
      sourceMaps: false,
    });
    expect(easArgs).toContain("--skip-bundler");
    expect(easArgs).toContain("--input-dir");
    expect(easArgs).toContain("/tmp/out");
    expect(easArgs).not.toContain("--upload-source-maps");
  });

  it("supports --clear-cache and --source-maps flags", () => {
    expect(
      buildExpoExportArgs({
        outputDir: "/tmp/out",
        clearCache: true,
        maxWorkers: 8,
      }),
    ).toContain("--clear");

    expect(
      buildEasUpdateArgs({
        branch: "production",
        message: "Ship fix",
        inputDir: "/tmp/out",
        sourceMaps: true,
      }),
    ).toContain("--upload-source-maps");
  });
});
