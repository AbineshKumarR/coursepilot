import { BrowserRouter, Routes, Route, useLocation, useNavigate } from "react-router";

import MainLayout from "./components/layout/MainLayout";
import LandingPage from "./pages/LandingPage";
import ExplorePage from "./pages/ExplorePage";
import WriteReviewPage from "./pages/WriteReviewPage";
import ErrorBoundary from "./components/status/ErrorBoundary";

function AppRoutes() {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <ErrorBoundary
      resetKey={location.pathname}
      onGoHome={() => navigate("/", { replace: true })}
    >
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/write-review" element={<WriteReviewPage />} />
        </Route>
      </Routes>
    </ErrorBoundary>
  );
}

export default function AppRouter() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
