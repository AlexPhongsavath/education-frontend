import { Route, Routes } from "react-router-dom";
import { Empty, PageHead } from "./components/ui";
import { t } from "./i18n";
import { PublicLayout } from "./layouts/PublicLayout";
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
    <Routes>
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
  );
}
