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
      also: [],
    });
  });

  it("refuses an older build that cannot run the current code", () => {
    expect(() => parseOtaArgs(["-m", "Fix", "--also", "1.6.0"])).toThrow(/cannot run this update/);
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

  it("resolves the latest Play Store SDK 58 runtime", () => {
    expect(resolveLatestRuntime("2.0.0")).toBe("2.0.0-sdk58-widgets-pdf-v1");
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
