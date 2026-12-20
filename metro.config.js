const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");
const path = require("node:path");

const config = getDefaultConfig(__dirname);

// Generated OTA checkouts must not be watched or bundled as app source.
const existingBlockList = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(existingBlockList)
    ? existingBlockList
    : existingBlockList
      ? [existingBlockList]
      : []),
  /[/\\]artifacts[/\\].*/,
];

// Expo SQLite loads its web runtime from a WebAssembly asset.
if (!config.resolver.assetExts.includes("wasm")) {
  config.resolver.assetExts.push("wasm");
}

// Defer non-startup module evaluation until first access for faster cold startup.
// Keep inlineRequires off for expo-widgets registry bundles so widget layouts register eagerly.
const defaultGetTransformOptions = config.transformer.getTransformOptions;
config.transformer.getTransformOptions = async (entryPoints, options, getDependenciesOf) => {
  const base = defaultGetTransformOptions
    ? await defaultGetTransformOptions(entryPoints, options, getDependenciesOf)
    : {};
  const isWidgetEntry =
    Array.isArray(entryPoints) &&
    entryPoints.some((entry) => entry.includes("expo-widgets"));
  return {
    ...base,
    transform: {
      ...base?.transform,
      experimentalImportSupport: true,
      inlineRequires: !isWidgetEntry,
    },
  };
};

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === "web" && moduleName === "zustand/middleware") {
    return {
      filePath: path.join(__dirname, "node_modules/zustand/middleware.js"),
      type: "sourceFile",
    };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = withNativeWind(config, { input: "./src/global.css" });
