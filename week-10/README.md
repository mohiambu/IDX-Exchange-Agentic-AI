# Week 10 — WhatsApp communication

The final coordinator in week-9/final-orchestrator.ts unifies property search, market analytics, recommendations, RAG, and memory. The WhatsApp handler adds durable, per-sender local state and delegates email drafts to Week 11. OpenClaw is the WhatsApp transport and manages typing indicators; this adapter returns text only.

This bundle adds new files and does not replace Week 3–9 originals. Run the commands from the repository root (not from inside week-10).

```powershell
npx.cmd tsx week-10/whatsapp.ts demo-local "Find 2 bedroom condos in Irvine under 800k"
npx.cmd tsx week-10/whatsapp.ts demo-local "With 2 bathrooms"
npx.cmd tsx week-10/whatsapp.ts demo-local "What is the median home price in Irvine?"
npx.cmd tsx week-10/whatsapp.ts demo-local "Recommend a cozy cabin with mountain views"
npx.cmd tsx week-10/whatsapp.ts demo-local "What does DOM mean?"
```

OpenClaw: copy the skill with the setup script in Week 12. In a separate PowerShell run your already-installed OpenClaw gateway if it is not running. Keep that window open. Test real responses in WhatsApp; the local CLI mock tests do not verify the real transport. Never give WhatsApp group users access to the same session or outbound tools.

The state files are ignored by Git and contain search history, recipient addresses and drafts; keep them private. A crash during a request can leave a .lock directory. Only remove that particular lock after verifying no related adapter process remains active. Do not delete session files to retry a possibly sent email.
