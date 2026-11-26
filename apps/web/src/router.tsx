import { createBrowserRouter } from "react-router";
import { AppLayout } from "./layouts/AppLayout";
import { BrowsePage } from "./pages/BrowsePage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { RepoPage } from "./pages/RepoPage";
import { SettingsPage } from "./pages/SettingsPage";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    children: [
      { index: true, element: <BrowsePage /> },
      { path: "repos/:owner/:name", element: <RepoPage /> },
      { path: "settings", element: <SettingsPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
