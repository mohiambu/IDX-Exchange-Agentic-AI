# Final Capstone — IDX Multi-Agent Real Estate Assistant

## Quick start (Windows PowerShell)

Extract this archive into the existing repository root, alongside week-0 through week-9. It adds a final coordinator and Weeks 10–12 without overwriting the existing files.

```powershell
cd "$HOME\OneDrive\Desktop\IDX-Exchange-Agentic-AI"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\week-12\setup.ps1 -InstallSkill
```

This explicit, per-process bypass runs only the provided setup script; your system execution policy is not changed. Inspect setup.ps1 before running if desired. It installs nodemailer, runs mock tests, and backs up old IDX skills before installing the unified skill. To run manually without the script: npm.cmd install nodemailer; npx.cmd tsx week-12/test-final.ts; then copy the skill yourself. Ensure .env files are ignored by Git.

Required local files: week-3/.env, week-6/.env, week-6/property-embeddings.json, week-8/rag-index.json, and the earlier Week 2–9 sources. Regenerate the existing indexes using their original scripts if missing.

Run these in PowerShell from the repo root:

```powershell
npx.cmd tsx week-10/whatsapp.ts demo-local 'Find 2 bedroom condos in Irvine under 800k and tell me about market trends'
npx.cmd tsx week-10/whatsapp.ts demo-local 'With 2 bathrooms'
npx.cmd tsx week-10/whatsapp.ts demo-local 'Recommend a cozy cabin with mountain views'
npx.cmd tsx week-10/whatsapp.ts demo-local 'Show similar listings like this'
npx.cmd tsx week-10/whatsapp.ts demo-local 'What does DOM mean?'
npx.cmd tsx week-10/whatsapp.ts demo-local 'Draft a weekly market report for Irvine to demo@example.com'
```

Each invocation closes the SQL pool. The same demo-local ID shares test memory; actual WhatsApp must use a trusted stable sender identity.

## WhatsApp
In a separate PowerShell, if not already running:
```powershell
node "$HOME\openclaw\openclaw.mjs" gateway run
```
Leave the gateway running. In another terminal:
```powershell
node "$HOME\openclaw\openclaw.mjs" channels status --probe
node "$HOME\openclaw\openclaw.mjs" skills list | Select-String "idx-final-assistant"
```
When connected and healthy, send the demo-script messages over WhatsApp. If the old session still uses old skills, start a new conversation session in the OpenClaw UI and verify the unified skill. If necessary, restart the gateway and recheck. Never relink a healthy WhatsApp connection unnecessarily. See week-10/README.md.

## Email
See week-11/README.md for preview, cancellation, dry-run and optional live SMTP setup. Default simulation requires no credentials.

## Deliverable checklist
- [x] Unified coordinator and WhatsApp adapter source
- [x] Persistent session memory with isolation
- [x] Comp assessment implementation
- [x] Email draft-and-approve code and market template
- [x] Architecture diagram, schema notes and reflection draft
- [x] Mock-service test suite (20 passing checks in the build workspace)
- [ ] Local smoke tests using your actual databases, Gemini and indexes
- [ ] End-to-end WhatsApp demo (including approvals)
- [ ] Optional actual SMTP delivery test with authorized recipient
- [ ] Supplement missing Primer and Trestle documents in Week 8 if required; rebuild RAG index locally
- [ ] Review and personalize reflection, record video and push source files to GitHub

The Week 6 index is intentionally a small prototype sample rather than all active properties. The final coordinator uses the indexed candidates, checks current status and prices against the loaded database, and adds the handbook-style 60/40 similarity and sold-comps assessment for selected listings. Scope and historical dates are disclosed. A passing mock suite is NOT a claim of completed live integration.

## Commit safely
Review changes before committing. Only stage intended source and docs. Verify no .env, MLS data, embedding JSON, RAG index, draft state or credentials are staged.

```powershell
git -c gc.auto=0 status --short
git check-ignore week-3/.env week-6/.env week-11/.env week-10/.runtime/example.json week-6/property-embeddings.json week-8/rag-index.json
git -c gc.auto=0 add week-9/final-types.ts week-9/final-orchestrator.ts week-9/final-services.ts week-10 week-11 week-12 package.json package-lock.json
git diff --cached --name-only
git -c gc.auto=0 commit -m "Implement final WhatsApp assistant, email approvals and capstone"
git -c gc.auto=0 push origin main
```
If the push is rejected because the remote changed, fetch and resolve safely (do not force push). Earlier local modifications in Weeks 3–5 are intentionally left untouched; review separately.
