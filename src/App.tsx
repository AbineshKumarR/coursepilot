import { BrowserRouter, Routes, Route } from "react-router";

import MainLayout from "./components/layout/MainLayout";
import LandingPage from "./pages/LandingPage";
import ExplorePage from "./pages/ExplorePage";
import WriteReviewPage from "./pages/WriteReviewPage";

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/write-review" element={<WriteReviewPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}