import { Outlet, useLocation } from "react-router";
import Navbar from "./Navbar";
import ParticleWaveCanvas from "../landing/ParticleWaveCanvas";

export default function MainLayout() {
  const { pathname } = useLocation();
  const isLandingRoute = pathname === "/";

  return (
    <div
      className={`min-h-screen ${
        isLandingRoute ? "bg-black" : "relative bg-[#05060a]"
      }`}
    >
      {!isLandingRoute && <ParticleWaveCanvas fixed />}
      <Navbar />

      <main className={isLandingRoute ? undefined : "relative z-10"}>
        <Outlet />
      </main>
    </div>
  );
}
