import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { Empty, Loading, PageHead } from "./components/ui";
import { t } from "./i18n";
import { PublicLayout } from "./layouts/PublicLayout";
import { ForgotPage, LoginPage, SetupPage } from "./pages/auth/AuthPages";
import { AboutPage } from "./pages/public/About";
import { CalendarPage } from "./pages/public/Calendar";
import { ContactPage } from "./pages/public/Contact";
import { DownloadsPage } from "./pages/public/Downloads";
import { HomePage } from "./pages/public/Home";
import { HospitalsPage } from "./pages/public/Hospitals";
import { PostDetailPage } from "./pages/public/PostDetail";
import { PostListPage } from "./pages/public/PostList";
import { ResearchPage } from "./pages/public/Research";
import { ResidentsPage } from "./pages/public/Residents";
import { StaffPage } from "./pages/public/Staff";

const MemberLayout = lazy(() => import("./layouts/MemberLayout").then((m) => ({ default: m.MemberLayout })));
const AttendanceLivePage = lazy(() => import("./pages/member/Attendance").then((m) => ({ default: m.AttendanceLivePage })));
const ClassPage = lazy(() => import("./pages/member/ClassPage").then((m) => ({ default: m.ClassPage })));
const ClassesPage = lazy(() => import("./pages/member/Classes").then((m) => ({ default: m.ClassesPage })));
const DashboardPage = lazy(() => import("./pages/member/Dashboard").then((m) => ({ default: m.DashboardPage })));
const LessonPage = lazy(() => import("./pages/member/Lessons").then((m) => ({ default: m.LessonPage })));
const NotificationsPage = lazy(() => import("./pages/member/Notifications").then((m) => ({ default: m.NotificationsPage })));
const ProfilePage = lazy(() => import("./pages/member/Profile").then((m) => ({ default: m.ProfilePage })));
const ScanPage = lazy(() => import("./pages/member/Scan").then((m) => ({ default: m.ScanPage })));

const OverviewPage = lazy(() => import("./pages/admin/Overview").then((m) => ({ default: m.OverviewPage })));
const ContentPage = lazy(() => import("./pages/admin/Content").then((m) => ({ default: m.ContentPage })));
const SettingsPage = lazy(() => import("./pages/admin/Settings").then((m) => ({ default: m.SettingsPage })));
const UsersPage = lazy(() => import("./pages/admin/Users").then((m) => ({ default: m.UsersPage })));
const RolesPage = lazy(() => import("./pages/admin/Roles").then((m) => ({ default: m.RolesPage })));
const StoragePage = lazy(() => import("./pages/admin/Storage").then((m) => ({ default: m.StoragePage })));
const LogsPage = lazy(() => import("./pages/admin/Logs").then((m) => ({ default: m.LogsPage })));
const AttendanceReportsPage = lazy(() => import("./pages/admin/AttendanceReports").then((m) => ({ default: m.AttendanceReportsPage })));

const NEWS_CATS = [
  { id: "news", key: "news.category.news" as const },
  { id: "announcement", key: "news.category.announcement" as const },
];

function NotFound() {
  return (
    <>
      <PageHead title="404" />
      <div className="container"><Empty /></div>
    </>
  );
}

export function App() {
  return (
    <Suspense fallback={<div className="page"><Loading rows={2} /></div>}>
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route path="forgot" element={<ForgotPage />} />
      <Route path="setup" element={<SetupPage />} />
      <Route path="learn" element={<MemberLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="classes" element={<ClassesPage />} />
        <Route path="classes/:id/*" element={<ClassPage />} />
        <Route path="lessons/:id" element={<LessonPage />} />
        <Route path="attendance/:sid" element={<AttendanceLivePage />} />
        <Route path="scan" element={<ScanPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>
      <Route path="admin" element={<MemberLayout admin />}>
        <Route index element={<OverviewPage />} />
        <Route path="content" element={<ContentPage />} />
        <Route path="content/:module" element={<ContentPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="roles" element={<RolesPage />} />
        <Route path="storage" element={<StoragePage />} />
        <Route path="attendance" element={<AttendanceReportsPage />} />
        <Route path="logs" element={<LogsPage />} />
      </Route>
      <Route element={<PublicLayout />}>
        <Route index element={<HomePage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="staff" element={<StaffPage />} />
        <Route path="residents" element={<ResidentsPage />} />
        <Route path="news" element={<PostListPage module="news" titleKey="nav.news" base="/news" categories={NEWS_CATS} />} />
        <Route path="news/:id" element={<PostDetailPage module="news" titleKey="nav.news" base="/news" />} />
        <Route path="activities" element={<PostListPage module="activity" titleKey="nav.activities" base="/activities" />} />
        <Route path="activities/:id" element={<PostDetailPage module="activity" titleKey="nav.activities" base="/activities" />} />
        <Route path="research" element={<ResearchPage />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="downloads" element={<DownloadsPage />} />
        <Route path="hospitals" element={<HospitalsPage />} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    </Suspense>
  );
}
