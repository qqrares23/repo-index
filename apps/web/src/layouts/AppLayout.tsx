import { Outlet } from "react-router";
import { DRAWER_ID, Navbar } from "../components/layout/Navbar";
import { Sidebar } from "../components/layout/Sidebar";

/** Shell for every page: sticky navbar, responsive category drawer and the routed page. */
export function AppLayout() {
  return (
    <div className="drawer lg:drawer-open">
      <input id={DRAWER_ID} type="checkbox" className="drawer-toggle" />
      <div className="drawer-content flex min-h-screen flex-col">
        <Navbar />
        <main className="mx-auto w-full max-w-4xl flex-1 px-4 pt-8 pb-16 lg:px-10">
          <Outlet />
        </main>
      </div>
      <div className="drawer-side z-40">
        <label htmlFor={DRAWER_ID} aria-label="Close categories" className="drawer-overlay" />
        <Sidebar />
      </div>
    </div>
  );
}
