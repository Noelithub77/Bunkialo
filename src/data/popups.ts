import LiveUpdates from "@/utils/live-updates/native";
import { COLLEGE_URL } from "@/constants/dashboard";
import { CampusMapBanner, CampusMapPopupContent } from "@/components/dashboard/popup/campus-map-popup";
import { LiveUpdatesBanner } from "@/components/dashboard/popup/live-updates-popup";
import { AllpyqLaunchPopupContent } from "@/components/dashboard/popup/allpyq-launch-popup-content";
import { ReleasePopupContent } from "@/components/dashboard/popup/release-popup-content";
import { StarHero } from "@/components/dashboard/popup/star-hero";
import { Colors } from "@/constants/theme";
import type { PopupNotice } from "@/types";

// Only builds with the native cards can offer them.
const liveUpdatesNotice: PopupNotice[] = LiveUpdates
  ? [{
      id: "live-updates-2026-12",
      title: "Your class, always in view",
      description: "See the room and time left without opening the app. It also counts down the last 30 minutes of anything you haven't submitted.",
      timestamp: "2026-12-23T12:00:00+05:30",
      iconColor: Colors.accent,
      isImportant: true,
      ctaLabel: "Turn on",
      ctaAction: "enable-live-updates",
      ctaTint: true,
      closeButton: true,
      banner: LiveUpdatesBanner,
    }]
  : [];

export const POPUP_NOTICES: PopupNotice[] = [
  ...liveUpdatesNotice,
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
    id: "bunkialo-v1-5-2026-10",
    title: "Bunkialo v1.5",
    description: "Faster assignments and file previews in v1.5, plus new ways to use Bunkialo.",
    timestamp: "2026-10-19T12:00:00+05:30",
    icon: "sparkles",
    iconColor: Colors.status.info,
    isImportant: true,
    ctaLabel: "Update",
    ctaIcon: "download-outline",
    ctaAction: "open-url",
    ctaUrl: "https://github.com/Noelithub77/Bunkialo/releases/tag/v1.5.0(64)",
    highlights: [
      {
        title: "Android widgets", reference: "PR #34",
        description: "Timetable and mess menu on your home screen.",
        url: "https://github.com/Noelithub77/Bunkialo/pull/34",
      },
      {
        title: "Wear OS app", reference: "PR #32",
        description: "Timetable, mess menu and rotary scrolling on your watch.",
        url: "https://github.com/Noelithub77/Bunkialo/pull/32",
      },
      {
        title: "New: Bunkialo CLI", reference: "PR #35",
        description: "Courses, assignments and downloads from your terminal.",
        url: "https://github.com/Noelithub77/Bunkialo/pull/35",
      },
      {
        title: "New: landing page", reference: "Commit 75f7e6d",
        description: "A fresh tour of the app, CLI and campus tools.",
        url: "https://github.com/Noelithub77/Bunkialo/commit/75f7e6d7213fb17c1ce4d07057f5c47f61f1c048",
      },
    ],
    customContent: ReleasePopupContent,
  },
  {
    id: "allpyq-launch-2026-04",
    title: "AllPYQ Is Out",
    description:
      "AllPYQ is live: topic-wise PYQs, trend insights, instant AI solutions, and adaptive learning guides.",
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
    prompt: {
      firstShowAfterDays: 1,
      snoozeDays: 5,
      existingUsersBefore: "2026-11-08T08:00:00Z",
    },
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
