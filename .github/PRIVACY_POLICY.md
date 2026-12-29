# Privacy Policy

**Bunkialo**  
_Last Updated: December 29, 2026_

## 1. Introduction

Bunkialo is a student-focused Android and web app designed to help IIIT Kottayam students track their attendance and manage assignments from the institute's Learning Management System (LMS) and attendance portal. The Android app works on your device. The web app and AI assistants need Bunkialo's server, described in section 4.3. This Privacy Policy explains how we collect, use, store, and protect your information.

## 2. Information We Collect

### 2.1 Authentication Information

- **Username and Password**: In the Android app, your LMS and attendance portal logins are stored on your device using Expo Secure Store. The web app and AI assistants keep them on Bunkialo's server (section 4.3)
- **Session Cookies**: Temporary session cookies are maintained to keep you logged into the LMS

### 2.2 Academic Data

- **Attendance Records**: Course attendance data including dates, status (Present/Absent/Late/Excused), and remarks
- **Course Information**: Course names, IDs, and enrollment details
- **Timeline Events**: Assignment deadlines, events, and academic calendar information from the LMS

### 2.3 App Usage Data

- **User Preferences**: Settings for refresh intervals, notifications, and reminders
- **Local Data**: Bunk records, duty leave notes, and personal attendance tracking
- **App Logs**: Debug information stored locally for troubleshooting (never transmitted)

## 3. How We Use Your Information

### 3.1 Primary Purpose

- **Authentication**: To securely log you into the IIIT Kottayam LMS
- **Data Synchronization**: To fetch and display your attendance and assignment information
- **Offline Access**: To cache data for use when internet connectivity is unavailable
- **Notifications**: To send you reminders about upcoming assignments and attendance thresholds

### 3.2 Data Processing

- In the Android app, your academic data is processed on your device
- In the web app and for AI assistants, Bunkialo's server passes requests between you and the college portals

## 4. Data Storage and Security

### 4.1 Local Storage

- **Credentials**: Stored using Expo Secure Store with device-level encryption
- **Academic Data**: Stored locally using AsyncStorage for offline access
- **User Preferences**: Stored locally to maintain your app settings

### 4.2 Security Measures

- In the Android app, credentials are encrypted using the device's secure storage mechanisms
- Session cookies are cleared upon logout
- Connections to Bunkialo's server and the college portals use HTTPS

### 4.3 Web App and AI Assistants

A browser cannot talk to the college portals directly, so the web app uses Bunkialo's server, which runs on Cloudflare.

- **What it keeps**: your LMS and attendance portal logins, their session cookies, and, when you turn on notifications, your notification address and reminders
- **How it is kept**: encrypted, with a key held in Cloudflare Secrets Store that cannot be read back. The server unlocks a login only to sign in to the college portals for you
- **Why**: to sign in again when a portal ends your session, so that you sign in to Bunkialo once
- **How long**: until you sign out, or 400 days after your last use
- **In your browser**: the web app also remembers your logins in this browser until you sign out
- **AI assistants**: when you allow an assistant such as Claude or ChatGPT, the server keeps a separate copy of the same logins for it. It is deleted when you disconnect your last assistant, or 400 days after its last use. The assistant never receives your passwords
- **Your approval**: an assistant can read your data. It cannot submit or remove work, send or withdraw a leave, post in a forum or give course feedback until you confirm that request, in Bunkialo's card inside the assistant or on Bunkialo's website. Leaves are confirmed on the website only

## 5. Data Sharing and Disclosure

### 5.1 No Third-Party Sharing

- We do not sell or rent your personal information, or share it with anyone except an AI assistant you allow
- An assistant you allow receives the data it asks for, such as attendance, leaves and course files. Its own privacy policy then applies
- No analytics or advertising SDKs are integrated into this app

### 5.2 College Portals

- Your logins are sent only to the IIIT Kottayam LMS and attendance portal, and to the campus Wi-Fi login when you use WiFix
- This communication is necessary to fetch your attendance and assignment data

## 6. Your Rights and Choices

### 6.1 Data Control

- **Access**: You can view all your stored data within the app
- **Deletion**: Clear credentials and logout to remove all stored authentication data
- **Modification**: Update your preferences and bunk records at any time
- **Export**: Your data is stored locally and accessible through device file management

### 6.2 Account Management

- **Login/Logout**: Full control over your LMS session
- **AI Assistants**: See and disconnect assistants under Settings, AI assistants
- **Background Sync**: Control over automatic data refresh intervals

## 7. Children's Privacy

This app is designed for university students (typically 18+ years of age). We do not knowingly collect information from children under 13. If you are a parent or guardian and believe your child has provided us with personal information, please contact us immediately.

## 8. Data Retention

### 8.1 Local Data

- Attendance data is retained until you manually clear it or uninstall the app
- Cached assignment data is refreshed according to your sync settings
- App preferences are retained until you change them or uninstall the app

### 8.2 Session Data

- Session cookies are automatically cleared when you logout
- Authentication tokens are valid only for the current LMS session

## 9. Changes to This Privacy Policy

We may update this Privacy Policy from time to time. We will notify you of any changes by:

- Updating the "Last Updated" date at the top of this policy
- Displaying a notification within the app when significant changes occur

## 10. Contact Information

If you have questions or concerns about this Privacy Policy, please contact us:

- **App Name**: Bunkialo
- **Purpose**: Student attendance and assignment tracking for IIIT Kottayam

## 11. Technical Implementation Details

### 11.1 Libraries Used

- `expo-secure-store`: For encrypted credential storage
- `@react-native-async-storage/async-storage`: For local data caching
- `axios`: For secure HTTP communications with the LMS
- `htmlparser2`: For parsing LMS HTML responses locally

### 11.2 Network Communications

- **College Portals**: `lmsug24.iiitkottayam.ac.in` and `attendance.iiitkottayam.ac.in`
- **Android App**: Device ↔ college portals
- **Web App and AI Assistants**: Browser or assistant ↔ `bunkialo.allpyq.in` ↔ college portals
- **No Analytics**: No tracking or analytics libraries are used

## 12. Important Notes

- This app is **not affiliated** with IIIT Kottayam or the official LMS development team
- The app acts as a **client interface** to the existing LMS
- All academic data remains the property of IIIT Kottayam and is subject to their policies
- This Privacy Policy covers only the Bunkialo app's handling of your data

---

**By using Bunkialo, you acknowledge that you have read and understood this Privacy Policy.**
