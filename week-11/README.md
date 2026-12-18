# Week 11 — Email workflows and safety

No external email is sent by default. Drafts retain recipient, subject, exact body, expiry, mode and random approval ID. A different session, expired draft, duplicate approval, cancellation or a mode change cannot authorize a send. The state lock prevents overlapping approvals for the same session; a persisted sending state blocks automatic retry after a crash.

Examples from repository root:

```powershell
npx.cmd tsx week-10/whatsapp.ts demo-local "Draft a weekly market report for Irvine to demo@example.com"
# Copy the exact APPROVE command printed by the preview. Example format only:
# npx.cmd tsx week-10/whatsapp.ts demo-local "APPROVE YOUR_DISPLAYED_ID"
```

Other commands after a search: save search; draft a listing alert to demo@example.com; draft a property summary to demo@example.com; draft a recommendation digest to demo@example.com; drafts; CANCEL followed by the ID.

Listing alerts check contract dates since a saved search, on demand only. There is no autonomous scheduler or external outreach. Email property cards include available photo counts, not image attachments.

## Optional real Gmail test (only if authorized)

Install nodemailer (see Week 12 setup). Copy .env.example to .env, fill EMAIL_USER and an app password privately, add only your own test email to EMAIL_ALLOWED_RECIPIENTS, and set EMAIL_MODE=live. Never commit .env, passwords, draft state, or data. Preview again after changing modes. Approve only after verifying every detail. Revert to dry-run after the demo.

The adapter trusts the authenticated OpenClaw sender supplied by the skill. A prompt-driven exec integration cannot cryptographically prove a user authored the approval command. Tool-level sender binding and a separate authenticated confirmation UI would be needed before production deployment. Keep live mail disabled unless the environment and sender are controlled. SMTP acceptance is not proof of inbox delivery.
