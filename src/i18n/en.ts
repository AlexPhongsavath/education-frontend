/** English UI text. Every key must also be in lo.ts (typed: a missing Lao key fails `tsc`). */
import { memberEn } from "./member.en";
import { adminEn } from "./admin.en";

export const en = {
  ...memberEn,
  ...adminEn,
  // navigation
  "nav.home": "Home",
  "nav.about": "About",
  "nav.staff": "Faculty & Staff",
  "nav.residents": "Residents & Interns",
  "nav.news": "News",
  "nav.activities": "Activities",
  "nav.research": "Research & Awards",
  "nav.calendar": "Calendar",
  "nav.downloads": "Downloads",
  "nav.hospitals": "Training Hospitals",
  "nav.contact": "Contact",
  "nav.more": "More",
  "nav.menu": "Menu",
  "nav.close": "Close menu",
  "nav.login": "Sign in",
  "nav.myClasses": "My classes",
  "nav.skip": "Skip to content",

  // theme & language
  "theme.title": "Appearance",
  "theme.mode": "Mode",
  "theme.light": "Light",
  "theme.dark": "Dark",
  "theme.system": "Auto",
  "theme.toDark": "Switch to dark mode",
  "theme.toLight": "Switch to light mode",
  "screen.tools": "Screen",
  "screen.lightMode": "Light mode",
  "screen.darkMode": "Dark mode",
  "screen.fullscreen": "Full screen",
  "screen.exitFullscreen": "Exit full screen",
  "lang.switch": "Language",
  "install.button": "Install app",
  "install.title": "Install the app",
  "install.why": "Open the website like an app: full screen, straight from your home screen or desktop.",
  "install.done": "Got it",
  "install.next": "Next",
  "install.back": "Back",
  "install.stepOf": "Step {n} of {total}",
  "install.tab.ios": "iPhone / iPad",
  "install.tab.android": "Android",
  "install.tab.desktop": "Computer",
  "install.ios.1": "Tap ⋯ in Safari's bottom bar. (Older iPhones: tap Share in the middle of the bottom bar and skip to step 3.)",
  "install.ios.2": "Tap Share.",
  "install.ios.3": "Scroll down and tap “Add to Home Screen”.",
  "install.ios.4": "Tap Add at the top right. The app icon appears on your home screen.",
  "install.android.1": "Tap the ⋮ menu at the top right of Chrome.",
  "install.android.2": "Tap “Install app” (or “Add to Home screen”).",
  "install.android.3": "Tap Install. The app icon appears on your home screen.",
  "install.desktop.1": "Chrome or Edge: click the install icon at the right of the address bar.",
  "install.desktop.2": "Click Install. The app opens in its own window.",
  "install.desktop.3": "Safari on Mac: choose File → Add to Dock. (Firefox can't install apps: use Chrome or Edge.)",

  // common
  "common.readMore": "Read more",
  "common.viewAll": "View all",
  "common.back": "Back",
  "common.loading": "Loading…",
  "common.error": "Something went wrong. Please try again.",
  "common.retry": "Try again",
  "common.empty": "Nothing here yet.",
  "common.search": "Search",
  "common.searchPlaceholder": "Search by title…",
  "common.prev": "Previous",
  "common.next": "Next",
  "common.pageOf": "Page {page} of {pages}",
  "common.close": "Close",
  "common.download": "Download",
  "common.signInToDownload": "Sign in to download",
  "common.all": "All",
  "common.views": "{n} views",
  "common.share": "Share",
  "common.sample": "Sample",

  // home
  "home.latestNews": "Latest news",
  "home.upcoming": "Upcoming events",
  "home.activities": "Recent activities",
  "home.quickLinks": "Quick links",
  "home.visitorsToday": "Visitors today",
  "home.visitorsTotal": "Total visitors",
  "home.classroomTitle": "Online classroom",
  "home.classroomText": "Lessons, videos and documents from your teachers, and QR attendance for on-site classes.",
  "home.classroomCta": "Go to my classes",
  "home.noEvents": "No upcoming events.",
  "home.welcome": "Welcome to {name}",

  // about
  "about.history": "History",
  "about.vision": "Vision",
  "about.mission": "Mission",
  "about.curriculum": "Curriculum",

  // staff
  "staff.head": "Department leadership",
  "staff.faculty": "Faculty",
  "staff.support": "Support staff",
  "staff.specialty": "Specialty",

  // residents
  "residents.residents": "Residents",
  "residents.interns": "Interns",
  "residents.other": "Other",
  "residents.year": "Year {n}",
  "residents.cohort": "Class of {n}",
  "residents.portalTitle": "Residents' area",
  "residents.portalText": "Schedules, grades and private documents are in the members' area. Sign in with your student ID and PIN.",

  // news
  "news.category.news": "News",
  "news.category.announcement": "Announcement",

  // research
  "research.research": "Research",
  "research.awards": "Awards",

  // calendar
  "calendar.list": "List",
  "calendar.month": "Month",
  "calendar.today": "Today",
  "calendar.noEvents": "No events this month.",
  "calendar.place": "Place",

  // downloads
  "downloads.category.textbook": "Textbooks",
  "downloads.category.form": "Forms",
  "downloads.category.schedule": "Schedules",
  "downloads.category.other": "Other",
  "downloads.protected": "Members only",

  // hospitals
  "hospitals.partners": "Partner links",

  // contact
  "contact.address": "Address",
  "contact.phone": "Phone",
  "contact.email": "Email",
  "contact.follow": "Follow us",
  "contact.map": "Map",

  // footer
  "footer.rights": "© {year} {name}. All rights reserved.",
  "footer.quick": "Explore",
  "footer.contact": "Contact",
} as const;

export type Key = keyof typeof en;
