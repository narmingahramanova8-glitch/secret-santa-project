import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { App, Shell } from "./App";
import { readShareHash } from "./share/shareLink";
import { SharedRevealPage } from "./ui/SharedRevealPage";

/** Hash routing on load and on every hashchange (FR-026e). */
function Root() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  const shared = readShareHash(hash);
  if (shared !== null) {
    return (
      <Shell>
        <SharedRevealPage encoded={shared} />
      </Shell>
    );
  }
  return <App />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
