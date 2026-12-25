import { lazy, Suspense, useRef } from "react";
import { useMatch } from "react-router";
import { LazyMotion, MotionConfig } from "motion/react";
import { AccountExitContext } from "./hooks/useAccountExit";
import { AuthProvider } from "./context/AuthContext";
import { ENABLE_DEMO_SUPPLIER_SWITCHER, ENABLE_DEMO_WORKER_SWITCHER } from "./services/demoConfig";
import WorkspaceGate from "./components/common/WorkspaceGate";
import { ProtectedRoute, SystemStatusPage } from "./components/common/ProtectedRoute";
import { loadPage } from "./utils/loadPage";

// Each entry is its own chunk: a dashboard visit never downloads the auth scene, and a sign-in never
// downloads a dashboard.
const loadDashboard = {
  admin: () => import("./pages/admin/AdminPage"),
  client: () => import("./pages/client/ClientPage"),
  engineer: () => import("./pages/engineer/EngineerPage"),
  supplier: () => import("./pages/supplier/SupplierPage"),
  worker: () => import("./pages/worker/WorkerPage"),
};
const AuthEntry = lazy(loadPage(() => import("./pages/auth/AuthEntry")));
const AdminPage = lazy(loadPage(loadDashboard.admin));
const ClientPage = lazy(loadPage(loadDashboard.client));
const EngineerPage = lazy(loadPage(loadDashboard.engineer));
const SupplierPage = lazy(loadPage(loadDashboard.supplier));
const WorkerPage = lazy(loadPage(loadDashboard.worker));

// Opened on a dashboard address: download its code while the session is being checked, not after.
// A failed download is ignored here; the lazy page above reports it.
const openedOn = window.location.pathname.split("/")[1];
if (Object.hasOwn(loadDashboard, openedOn)) loadDashboard[openedOn]().catch(() => {});

// <m.*> components carry no animation code; LazyMotion fetches it in its own chunk alongside the page.
const loadMotionFeatures = loadPage(() => import("./utils/motionFeatures").then((module) => module.default));

export default function App() {
  const accountExitGuard = useRef(null);
  // reducedMotion="user" makes every motion/react animation honour the OS "reduce motion" setting.
  return (
    <LazyMotion features={loadMotionFeatures} strict>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <AccountExitContext.Provider value={accountExitGuard}><AppRoutes /></AccountExitContext.Provider>
        </AuthProvider>
      </MotionConfig>
    </LazyMotion>
  );
}

function AppRoutes() {
  const rootAuth = useMatch("/");
  const signInRoute = useMatch("/auth/sign-in");
  const signUpRoute = useMatch("/auth/sign-up");
  const forgotRoute = useMatch("/auth/forgot-password");
  const resetRoute = useMatch("/auth/reset-password");
  const forbiddenRoute = useMatch("/forbidden");
  const pendingRoute = useMatch("/account/pending");
  const inactiveRoute = useMatch("/account/inactive");

  const admin = useMatch("/admin/*");
  const client = useMatch("/client/*");
  const engineer = useMatch("/engineer/*");
  const supplier = useMatch("/supplier/*");
  const worker = useMatch("/worker/*");

  if (rootAuth || signInRoute || signUpRoute || forgotRoute || resetRoute) {
    return <Suspense fallback={null}><AuthEntry /></Suspense>;
  }
  if (forbiddenRoute) return <SystemStatusPage kind="forbidden" />;
  if (pendingRoute) return <SystemStatusPage kind="pending-account" />;
  if (inactiveRoute) return <SystemStatusPage kind="inactive-account" />;

  if (admin) {
    return (
      <ProtectedRoute expectedRole="Administrator" allowDevUnauthenticated>
        <Suspense fallback={<WorkspaceGate kind="loading" />}><AdminPage /></Suspense>
      </ProtectedRoute>
    );
  }
  if (client) {
    return (
      <ProtectedRoute expectedRole="Client" allowDevUnauthenticated>
        <Suspense fallback={<WorkspaceGate kind="loading" />}><ClientPage /></Suspense>
      </ProtectedRoute>
    );
  }
  if (engineer) {
    return (
      <ProtectedRoute expectedRole="Engineer" allowDevUnauthenticated>
        <Suspense fallback={<WorkspaceGate kind="loading" />}><EngineerPage /></Suspense>
      </ProtectedRoute>
    );
  }
  if (supplier) {
    return (
      <ProtectedRoute expectedRole="Supplier" allowDevUnauthenticated={ENABLE_DEMO_SUPPLIER_SWITCHER}>
        <Suspense fallback={<WorkspaceGate kind="loading" />}><SupplierPage /></Suspense>
      </ProtectedRoute>
    );
  }
  if (worker) {
    return (
      <ProtectedRoute expectedRole="Worker" allowDevUnauthenticated={ENABLE_DEMO_WORKER_SWITCHER}>
        <Suspense fallback={<WorkspaceGate kind="loading" />}><WorkerPage /></Suspense>
      </ProtectedRoute>
    );
  }

  return <SystemStatusPage kind="not-found" />;
}
