import LiveUpdates from "@/utils/live-updates/native";
import { COLLEGE_URL } from "@/constants/dashboard";
import { AssistantsBanner, AssistantsButtons } from "@/components/dashboard/popup/assistants-popup";
import { CampusMapBanner, CampusMapPopupContent } from "@/components/dashboard/popup/campus-map-popup";
import { LiveUpdatesBanner, LiveUpdatesButton } from "@/components/dashboard/popup/live-updates-popup";
import { AllpyqLaunchPopupContent } from "@/components/dashboard/popup/allpyq-launch-popup-content";
import { StarHero } from "@/components/dashboard/popup/star-hero";
import { Colors } from "@/constants/theme";
import { useSettingsStore } from "@/stores/settings-store";
import type { PopupNotice } from "@/types";

// The live bar is on by default. Only Android's own switch, when it is off, needs the user.
const liveUpdates = LiveUpdates;
/** Also opened from Settings. Null on builds without live updates. */
export const LIVE_UPDATES_NOTICE: PopupNotice | null = liveUpdates
  ? {
      id: "live-updates-switch-2026-12",
      title: "See your class without unlocking",
      description: "Turn this on in the page that opens.",
      timestamp: "2026-12-23T12:00:00+05:30",
      iconColor: Colors.accent,
      isImportant: true,
      ctaLabel: "Open settings",
      ctaAction: "enable-live-updates",
      ctaButton: LiveUpdatesButton,
      closeButton: true,
      banner: LiveUpdatesBanner,
      isNeeded: () => useSettingsStore.getState().liveUpdatesEnabled && !liveUpdates.isPromotionAllowed(),
    }
  : null;

export const POPUP_NOTICES: PopupNotice[] = [
  ...(LIVE_UPDATES_NOTICE ? [LIVE_UPDATES_NOTICE] : []),
  {
    id: "assistants-2026-12",
    title: "Unleash your agents with the Bunkialo connector",
    description: "Plan your DLs, take leaves and get help with assignments. Nothing is sent until you confirm.",
    timestamp: "2026-12-29T12:00:00+05:30",
    iconColor: Colors.accent,
    isImportant: true,
    ctaLabel: "Add in Settings",
    ctaAction: "add-assistant",
    ctaButton: AssistantsButtons,
    closeButton: true,
    banner: AssistantsBanner,
  },
  {
    id: "campus-map-2026-12",
    title: "Find any cabin",
    description: "Pick a professor and follow the path from your class.",
    timestamp: "2026-12-22T12:00:00+05:30",
    iconColor: Colors.accent,
    isImportant: true,
    ctaLabel: "Open campus map",
    ctaAction: "open-campus-map",
    ctaTint: true,
    closeButton: true,
    banner: CampusMapBanner,
    customContent: CampusMapPopupContent,
  },
  {
    id: "allpyq-launch-2026-04",
    title: "AllPYQ Is Out",
    description:
      "AllPYQ is live: topic-wise PYQs, trend insights, instant AI solutions, and adaptive learning guides.",
    notificationText: "Explore past papers and solutions at college.allpyq.in.",
    timestamp: "2026-04-14T12:00:00+05:30",
    iconColor: Colors.accent,
    isImportant: true,
    ctaLabel: "Explore AllPYQ",
    ctaAction: "open-url",
    ctaUrl: COLLEGE_URL,
    imageSourceDark: require("../../assets/icons/allpyq_dark.png"),
    imageSourceLight: require("../../assets/icons/allpyq_light.png"),
    customContent: AllpyqLaunchPopupContent,
  },
  // Feedback season is over; the tool stays under More and Settings.
  // {
  //   id: "course-feedback-2026-10",
  //   title: "Your feedback, your choice",
  //   description:
  //     "Feedback should always be optional. No one should feel pressured to fill in a form or give a particular rating. If you choose to respond, the answers are yours. This tool is only here to make it easier. You can find it any time under More or Settings.",
  //   timestamp: "2026-10-22T12:00:00+05:30",
  //   icon: "school",
  //   iconColor: Colors.status.info,
  //   isImportant: false,
  //   ctaLabel: "View course feedback",
  //   ctaAction: "open-course-feedback",
  // },
  {
    id: "star-on-github-2026-11",
    title: "Glad to be part of your sem",
    description:
      "If Bunkialo has helped you in any way, please consider giving us a star on GitHub. It means a lot to us. Bunkialo is fully open source too, and we welcome contributions and would be happy for it to be maintained and improved fully by the community.",
    notificationText: "If Bunkialo helped you, a star on GitHub means a lot to us.",
    timestamp: "2026-11-07T12:00:00+05:30",
    iconColor: Colors.accent,
    ctaLabel: "Star on GitHub",
    ctaIcon: "logo-github",
    ctaAction: "open-url",
    ctaUrl: "https://github.com/Noelithub77/bunkialo2",
    closeButton: true,
    secondaryCta: {
      label: "Check out my other projects",
      icon: "open-outline",
      url: "https://noel.is-a.dev/projects",
    },
    hero: StarHero,
  },
  // {
  //   id: "menu-update-2026-03",
  //   title: "Menu Updated",
  //   description:
  //     "The mess menu has been updated to the temporary menu of 2026.",
  //   timestamp: "2026-03-17T12:00:00+05:30",
  //   icon: "restaurant",
  //   iconColor: Colors.status.success,
  //   isImportant: true,
  // },
];
