import { lazy, Suspense, type ReactNode } from "react";
import { Route, Routes } from "react-router-dom";
import { Dialogs, Empty, Loading, PageHead } from "./components/ui";
import { t } from "./i18n";
import { useSchoolIcon } from "./lib/appIcon";
import { useMenu } from "./lib/menu";
import { useSite } from "./lib/site";
import { CustomPage } from "./pages/public/CustomPage";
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
const ClassEditPage = lazy(() => import("./pages/member/ClassEdit").then((m) => ({ default: m.ClassEditPage })));
const ClassesPage = lazy(() => import("./pages/member/Classes").then((m) => ({ default: m.ClassesPage })));
const DashboardPage = lazy(() => import("./pages/member/Dashboard").then((m) => ({ default: m.DashboardPage })));
const LessonEditPage = lazy(() => import("./pages/member/LessonEdit").then((m) => ({ default: m.LessonEditPage })));
const LessonPage = lazy(() => import("./pages/member/Lessons").then((m) => ({ default: m.LessonPage })));
const NotificationsPage = lazy(() => import("./pages/member/Notifications").then((m) => ({ default: m.NotificationsPage })));
const ProfilePage = lazy(() => import("./pages/member/Profile").then((m) => ({ default: m.ProfilePage })));
const ScanPage = lazy(() => import("./pages/member/Scan").then((m) => ({ default: m.ScanPage })));

const OverviewPage = lazy(() => import("./pages/admin/Overview").then((m) => ({ default: m.OverviewPage })));
const PostEditPage = lazy(() => import("./pages/admin/PostEdit").then((m) => ({ default: m.PostEditPage })));
const ContentPage = lazy(() => import("./pages/admin/Content").then((m) => ({ default: m.ContentPage })));
const PageEditPage = lazy(() => import("./pages/admin/PageEdit").then((m) => ({ default: m.PageEditPage })));
const SettingsPage = lazy(() => import("./pages/admin/Settings").then((m) => ({ default: m.SettingsPage })));
const UserEditPage = lazy(() => import("./pages/admin/UserEdit").then((m) => ({ default: m.UserEditPage })));
const UsersImportPage = lazy(() => import("./pages/admin/Users").then((m) => ({ default: m.UsersImportPage })));
const UsersPage = lazy(() => import("./pages/admin/Users").then((m) => ({ default: m.UsersPage })));
const RolesPage = lazy(() => import("./pages/admin/Roles").then((m) => ({ default: m.RolesPage })));
const StoragePage = lazy(() => import("./pages/admin/Storage").then((m) => ({ default: m.StoragePage })));
const LogsPage = lazy(() => import("./pages/admin/Logs").then((m) => ({ default: m.LogsPage })));
const AttendanceReportsPage = lazy(() => import("./pages/admin/AttendanceReports").then((m) => ({ default: m.AttendanceReportsPage })));

const newsCats = () => [
  { id: "news", label: t("news.category.news") },
  { id: "announcement", label: t("news.category.announcement") },
];

function NotFound() {
  return (
    <>
      <PageHead title="404" />
      <div className="container"><Empty /></div>
    </>
  );
}

/** A built-in page the school has switched off (Settings → Menu & pages) is not found. */
function On({ page, children }: { page: string; children: (label: string) => ReactNode }) {
  const menu = useMenu();
  if (!menu.loaded) return <div className="page"><Loading rows={2} /></div>;
  return menu.on(page) ? <>{children(menu.label(page))}</> : <NotFound />;
}

export function App() {
  useSchoolIcon(useSite().data?.site);
  return (
    <>
    <Dialogs />
    <Suspense fallback={<div className="page"><Loading rows={2} /></div>}>
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route path="forgot" element={<ForgotPage />} />
      <Route path="setup" element={<SetupPage />} />
      <Route path="learn" element={<MemberLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="classes" element={<ClassesPage />} />
        <Route path="classes/new" element={<ClassEditPage />} />
        <Route path="classes/:id/edit" element={<ClassEditPage />} />
        <Route path="classes/:id/lessons/new" element={<LessonEditPage />} />
        <Route path="classes/:id/*" element={<ClassPage />} />
        <Route path="lessons/:id" element={<LessonPage />} />
        <Route path="lessons/:lessonId/edit" element={<LessonEditPage />} />
        <Route path="attendance/:sid" element={<AttendanceLivePage />} />
        <Route path="scan" element={<ScanPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>
      <Route path="admin" element={<MemberLayout admin />}>
        <Route index element={<OverviewPage />} />
        <Route path="content" element={<ContentPage />} />
        <Route path="content/:module" element={<ContentPage />} />
        <Route path="content/:module/new" element={<PostEditPage />} />
        <Route path="content/:module/:postId/edit" element={<PostEditPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="pages/:page" element={<PageEditPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="users/new" element={<UserEditPage />} />
        <Route path="users/import" element={<UsersImportPage />} />
        <Route path="users/:id/edit" element={<UserEditPage />} />
        <Route path="roles" element={<RolesPage />} />
        <Route path="storage" element={<StoragePage />} />
        <Route path="attendance" element={<AttendanceReportsPage />} />
        <Route path="logs" element={<LogsPage />} />
      </Route>
      <Route element={<PublicLayout />}>
        <Route index element={<HomePage />} />
        <Route path="about" element={<On page="about">{(l) => <AboutPage title={l} />}</On>} />
        <Route path="staff" element={<On page="staff">{(l) => <StaffPage title={l} />}</On>} />
        <Route path="residents" element={<On page="residents">{(l) => <ResidentsPage title={l} />}</On>} />
        <Route path="news" element={<On page="news">{(l) => <PostListPage module="news" title={l} base="/news" categories={newsCats()} />}</On>} />
        <Route path="news/:id" element={<On page="news">{(l) => <PostDetailPage module="news" title={l} base="/news" />}</On>} />
        <Route path="activities" element={<On page="activities">{(l) => <PostListPage module="activity" title={l} base="/activities" />}</On>} />
        <Route path="activities/:id" element={<On page="activities">{(l) => <PostDetailPage module="activity" title={l} base="/activities" />}</On>} />
        <Route path="research" element={<On page="research">{(l) => <ResearchPage title={l} />}</On>} />
        <Route path="calendar" element={<On page="calendar">{(l) => <CalendarPage title={l} />}</On>} />
        <Route path="downloads" element={<On page="downloads">{(l) => <DownloadsPage title={l} />}</On>} />
        <Route path="hospitals" element={<On page="hospitals">{(l) => <HospitalsPage title={l} />}</On>} />
        <Route path="contact" element={<On page="contact">{(l) => <ContactPage title={l} />}</On>} />
        <Route path="p/:slug" element={<CustomPage NotFound={() => <NotFound />} />} />
        <Route path="p/:slug/:id" element={<CustomPage NotFound={() => <NotFound />} />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    </Suspense>
    </>
  );
}
