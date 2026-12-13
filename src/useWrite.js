import { useRef, useState } from "react";

export function useWrite() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  function reset() {
    setError("");
    setStatus("");
  }

  async function run(operation, success = "Saved.", pending = "Saving…") {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setStatus(pending);
    setError("");
    try {
      await operation();
      setStatus(success);
    } catch (err) {
      setStatus("");
      setError(err.name === "Error" || err instanceof RangeError
        ? err.message : "Could not write to local storage. Check available space and retry.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return { run, reset, status, error, busy };
}
