# Trace TEST · Android acceptance

Use this procedure only with fictional entries. Leave the installed production app closed and its data untouched. Do not import personal files. This is an optional private test arrangement using Tailscale Serve. No Cloudflare project, public tunnel or production configuration change is needed.

## Prepare a separate test origin

1. Use a dedicated Android test user if available. Sign the PC and test phone into the same trusted private Tailscale network with HTTPS enabled. Keep access restricted to authorised testers. Use a non-sensitive PC name because certificate names can be public. Do not enable Funnel. Check `tailscale serve status` and `tailscale funnel status`. Stop if port 8443 is already configured or exposed, or if this origin has previously contained real data. Never reset another service to make room.
2. In a clean checkout of the approved candidate, verify `git status --short --branch` and `git rev-parse HEAD` against the handover. Stop local Vite processes before installing on Windows. In PowerShell at the repository root run the following.

```powershell
npm.cmd ci
node scripts/android-preview.mjs --check
node scripts/android-preview.mjs
```

The check runs a disposable local Chrome smoke test. The last command stays running. It builds an isolated copy from tracked application files under ignored rc.local, labels the header, title and manifest **Trace TEST** before the worker hashes are computed, and serves only built assets on 127.0.0.1 port 4177. The regular production build is untouched.

3. In a second PowerShell window run the following foreground proxy. Use the [Tailscale Serve documentation](https://tailscale.com/docs/reference/tailscale-cli/serve) to check prerequisites.

```powershell
tailscale serve --https=8443 http://127.0.0.1:4177
```

4. In ordinary Chrome on the connected test phone, open the exact HTTPS URL printed by Serve, typically `https://<pc>.<tailnet>.ts.net:8443/`. Check the hostname, port, trusted certificate, **Trace TEST** heading and empty journal. Stop if any check fails. Do not bypass certificate warnings. The distinct scheme, host and port give the test site independent storage and worker scope.
5. Reload online once. From Chrome's menu select **Add to Home screen → Install** and confirm the name **Trace TEST**. See [Google’s Android web app guide](https://support.google.com/chrome/answer/9658361?hl=en&co=GENIE.Platform%3DAndroid). Place the shortcut in a separate TEST folder. The icon artwork matches production. If Chrome offers only a shortcut, record installation as unverified.

## Phone checklist

- [ ] Launch the installed **Trace TEST** copy. Record a fictional waking score of zero, leave another field blank and save. Make another check-in and a daily reflection.
- [ ] Start an ongoing example with an unknown duration. Add an update. Pause a custom symptom and verify earlier entries remain visible.
- [ ] Start an unfinished entry, wait for Draft saved and close the app. Enable airplane mode and turn off Wi-Fi. Reopen from the TEST folder, recover the draft and verify History, Insights and a new offline save.
- [ ] Verify concise report defaults, original scale anchors, generation date and ongoing count. Check that private test text, treatments, questions and raw records appear only after selection. Review A4 output using a local destination.
- [ ] Check large text, TalkBack, touch reach, keyboard visibility and cancellation of deletion. Export only the synthetic JSON. Verify restore in a separate empty test profile, never in production.
- [ ] Record device, Chrome and Android versions, candidate SHA, results and any reproduction steps. Share only synthetic examples.

Reconnect and stop the Serve command with Ctrl+C. Check `tailscale serve status` to confirm the test route is gone. Stop the local server with Ctrl+C. Uninstall only **Trace TEST** from the test profile when finished. Leave production storage untouched.
