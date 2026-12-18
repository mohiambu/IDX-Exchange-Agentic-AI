# End-to-end architecture

```mermaid
flowchart TD
  U["Authenticated WhatsApp user"] --> OC["OpenClaw WhatsApp channel"]
  OC --> SK["idx-final-assistant skill"]
  SK --> H["Week 10 message handler"]
  H <--> ST["Local per-sender state<br/>Search filters, recent results, drafts"]
  H --> R["Final Week 9 coordinator"]
  R --> PS["Structured property search"]
  R --> M["Week 5 market analytics"]
  R --> REC["Semantic / hybrid recommendation"]
  R --> RAG["Week 8 RAG knowledge"]
  PS --> A[("MySQL rets_property")]
  M --> S[("MySQL california_sold")]
  REC --> A
  REC --> S
  REC --> V[("Week 6 local embedding index")]
  REC --> G["Gemini embedding API"]
  RAG --> D[("Local document index")]
  RAG --> G2["Gemini generation / retrieval"]
  H --> E["Week 11 email draft"]
  E --> P["Preview + unique approval ID"]
  P --> U
  U --> Q{"Exact approval for<br/>same sender and draft?"}
  Q -- No --> B["No send"]
  Q -- Yes --> EM["Dry-run by default;<br/>allowlisted SMTP only in live mode"]
  PS --> F["Formatted response"]
  M --> F
  REC --> F
  RAG --> F
  F --> OC
```

## Design notes

- OpenClaw is the real communication runtime; the skill invokes a fixed command with a trusted sender identity. The adapter itself is not a WhatsApp server.
- The Week 9 final coordinator uses two read-only calls in parallel for mixed property-plus-market requests.
- Filters, last listings and email drafts persist between adapter processes. No global shared demo-user in production.
- Gemini embeddings retrieve within the existing sample, then active/current metadata is rechecked in the loaded database. For a selected listing, structured similarity contributes up to 60 points and embedding cosine contributes up to 40. A recommendation can have no comparable estimate if too few sales are available.
- The email gate is separate from the model. Approvals expire and are one-time-use. The configured mail mode is bound to the preview; live send requires allowlisted recipient and credentials.
- This is a local internship prototype; the model-to-exec channel is not a production-grade authenticated approval API.
