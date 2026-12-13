import { useEffect, useState } from "react";

export default function Updates({ visible }) {
  const [waiting, setWaiting] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const sw = navigator.serviceWorker;
    let registration;
    const check = () => {
      if (registration?.waiting && sw.controller) setWaiting(registration.waiting);
    };
    const watch = () => registration.installing?.addEventListener("statechange", check);
    const refresh = () => registration?.update().catch(() => {});
    sw.register(import.meta.env.BASE_URL + "sw.js", { updateViaCache: "none" }).then(reg => {
      registration = reg;
      check();
      watch();
      reg.addEventListener("updatefound", watch);
      window.addEventListener("online", refresh);
    }).catch(() => setFailed(true));
    return () => {
      registration?.removeEventListener("updatefound", watch);
      window.removeEventListener("online", refresh);
    };
  }, []);

  if (!visible) return null;
  if (failed) return <p role="alert">Offline setup failed. Reopen Trace while online.</p>;
  if (!waiting) return null;
  return <div className="card">
    <p role="status">An update is ready. Finish your work in all Trace tabs before reloading.</p>
    <button onClick={() => {
      navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true });
      waiting.postMessage("activate");
    }}>Update and reload</button>
  </div>;
}
