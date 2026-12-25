// Shown when a page fails to load or crashes, in place of the router's raw error text.
import { useEffect } from "react";
import { useRouteError } from "react-router";
import WorkspaceGate from "./WorkspaceGate";

export default function CrashPage() {
  const error = useRouteError();
  useEffect(() => console.error(error), [error]);

  return (
    <WorkspaceGate
      kind="page-failed"
      primaryTo={null}
      secondaryAction={
        <button type="button" className="wasla-primary" onClick={() => window.location.reload()}>Try again</button>
      }
      tertiaryAction={<a className="ad-secondary" href="/">Go to sign in</a>}
    />
  );
}
