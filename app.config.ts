import type { ExpoConfig } from "expo/config";

type PackageJson = { version?: string };

const pkg = require("./package.json") as PackageJson;

function requirePackageVersion(): string {
  const v = pkg.version;
  if (typeof v !== "string" || v.trim().length === 0) {
    throw new Error("package.json version is missing or invalid");
  }
  return v;
}

export default ({ config }: { config: ExpoConfig }): ExpoConfig => {
  const pkgVersion = requirePackageVersion();
  const otaRuntime = process.env.OTA_RUNTIME_VERSION;
  if (
    otaRuntime &&
    ![
      // Matches COMPATIBLE_VERSIONS in scripts/ota-publish.ts.
      "2.0.0-sdk58-widgets-pdf-v1",
      "2.1.1-sdk58-widgets-pdf-v1",
      `${pkgVersion}-sdk58-widgets-pdf-v1`,
    ].includes(otaRuntime)
  ) {
    throw new Error("Unsupported SDK 58 OTA runtime");
  }
  const isExpoGoPreview = process.env.EXPO_GO_PREVIEW === "1";

  return {
    ...config,
    name: "Bunkialo2",
    slug: "Bunkialo2",
    owner: "ialexpo",
    orientation: "portrait",
    icon: "./assets/images/icon.png",
    scheme: "bunkialo",
    userInterfaceStyle: "automatic",
    ios: {
      bundleIdentifier: "com.codialo.Bunkialo2",
      supportsTablet: true,
      icon: {
        light: "./assets/images/ios-icon-light.png",
        dark: "./assets/images/ios-icon-dark.png",
        tinted: "./assets/images/ios-icon-tinted.png",
      },
      infoPlist: {
        UIBackgroundModes: ["fetch"],
      },
    },
    // Developer-facing build numbers are managed by EAS remote versioning.
    android: {
      softwareKeyboardLayoutMode: "resize",
      permissions: ["RECEIVE_BOOT_COMPLETED", "ACCESS_NETWORK_STATE"],
      adaptiveIcon: {
        backgroundColor: "#FFAB00",
        foregroundImage: "./assets/images/android-icon-foreground.png",
        monochromeImage: "./assets/images/android-icon-monochrome.png",
      },
      // Friends' links open in the app. public/.well-known/assetlinks.json proves the domain is ours.
      intentFilters: [
        {
          action: "VIEW",
          autoVerify: true,
          data: [{ scheme: "https", host: "bunkialo.allpyq.in", pathPrefix: "/friends" }],
          category: ["BROWSABLE", "DEFAULT"],
        },
      ],
      predictiveBackGestureEnabled: false,
      package: "com.codialo.Bunkialo2",
    },
    web: {
      output: "single",
      bundler: "metro",
      favicon: "./assets/images/favicon.png",
    },
    plugins: [
      "expo-router",
      [
        "expo-sharing",
        {
          android: {
            enabled: true,
            singleShareMimeTypes: ["image/*", "application/pdf"],
            multipleShareMimeTypes: ["image/*", "application/pdf"],
          },
          ios: {
            enabled: true,
            activationRule:
              'SUBQUERY(extensionItems, $item, SUBQUERY($item.attachments, $attachment, ANY $attachment.registeredTypeIdentifiers UTI-CONFORMS-TO "public.image" OR ANY $attachment.registeredTypeIdentifiers UTI-CONFORMS-TO "com.adobe.pdf").@count == $item.attachments.@count).@count == extensionItems.@count',
          },
        },
      ],
      "./plugins/with-app-shortcuts.ts",
      // Dangerous mods run in reverse registration order: patch after widget files exist.
      "./plugins/with-widget-refresh.ts",
      [
        "expo-widgets",
        {
          enableAndroid: true,
          widgets: [
            {
              name: "BunkialoTimetable",
              displayName: "Timetable",
              description: "Your class and time",
              ios: {
                supportedFamilies: ["systemSmall", "systemMedium"],
                contentMarginsDisabled: true,
                initialLayout: "./src/widgets/timetable.ios.tsx",
              },
              android: {
                targetCellWidth: 2,
                targetCellHeight: 1,
                minWidth: 150,
                minHeight: 100,
                resizeMode: "both",
                initialLayout: "./src/widgets/timetable.android.tsx",
              },
            },
            {
              name: "BunkialoMess",
              displayName: "Mess",
              description: "Meal and menu",
              ios: {
                supportedFamilies: ["systemSmall", "systemMedium"],
                contentMarginsDisabled: true,
                initialLayout: "./src/widgets/mess.ios.tsx",
              },
              android: {
                targetCellWidth: 3,
                targetCellHeight: 2,
                minWidth: 180,
                minHeight: 180,
                resizeMode: "both",
                initialLayout: "./src/widgets/mess.android.tsx",
              },
            },
          ],
        },
      ],
      [
        "expo-build-properties",
        {
          android: {
            enableMinifyInReleaseBuilds: true,
            enableShrinkResourcesInReleaseBuilds: true,
            // WorkManager uses reflection; Peek validates Glance nodes by package name.
            extraProguardRules: [
              "-keepnames class androidx.glance.**",
              "-keep class * extends androidx.work.InputMerger { <init>(); }",
              "-keep class * extends androidx.work.ListenableWorker { <init>(android.content.Context, androidx.work.WorkerParameters); }",
            ].join("\n"),
          },
        },
      ],
      "expo-background-task",
      [
        "expo-font",
        {
          android: {
            fonts: [
              {
                fontFamily: "ionicons",
                fontDefinitions: [
                  {
                    path: "./node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf",
                    weight: 400,
                  },
                ],
              },
              {
                // Nunito looks thin on black, so each weight draws one step bolder.
                fontFamily: "Nunito",
                fontDefinitions: [
                  { path: "./assets/fonts/Nunito-Regular.ttf", weight: 400 },
                  { path: "./assets/fonts/Nunito-SemiBold.ttf", weight: 500 },
                  { path: "./assets/fonts/Nunito-Bold.ttf", weight: 600 },
                  { path: "./assets/fonts/Nunito-ExtraBold.ttf", weight: 700 },
                ],
              },
            ],
          },
        },
      ],
      "expo-sqlite",
      "expo-web-browser",
      [
        "expo-notifications",
        {
          defaultChannel: "default",
          icon: "./assets/images/notification-icon.png",
          color: "#FFB930",
        },
      ],
      [
        "expo-splash-screen",
        {
          image: "./assets/images/splash-icon.png",
          imageWidth: 200,
          resizeMode: "contain",
          backgroundColor: "#000000",
          dark: { backgroundColor: "#000000" },
        },
      ],
    ],
    experiments: {
      typedRoutes: true,
      reactCompiler: true,
    },
    extra: {
      router: {},
      eas: {
        projectId: "7cbe49d9-9827-4df3-b86e-849443804d63",
      },
    },
    // Expo Go needs the SDK runtime; EAS builds use the app version contract.
    runtimeVersion: isExpoGoPreview
      ? { policy: "sdkVersion" }
      : (otaRuntime ?? `${pkgVersion}-sdk58-widgets-pdf-v1`),
    updates: {
      url: "https://u.expo.dev/7cbe49d9-9827-4df3-b86e-849443804d63",
    },

    version: pkgVersion,
  };
};
