# Written reflection — draft for Mohammed to personalize

During this internship, I developed a real estate assistant in stages, starting with natural-language parsing and SQL queries and then adding conversation memory, market analytics, Gemini embeddings, retrieval-augmented generation and multi-agent routing. I connected the property-search and market-analysis prototypes to WhatsApp through OpenClaw. The project helped me understand how structured data retrieval and AI-assisted search can work together.

One challenge was troubleshooting the WhatsApp gateway and its worker error. Updating and rebuilding OpenClaw restored the connection. Another challenge was handling ambiguous natural language: for example, the original city parser mistakenly interpreted “cabin with mountain views” as a city. These problems made it clear that testing the actual end-to-end workflow is essential, not just checking the code in isolation.

For the final integration I focused on session isolation, concise results and safety around outbound actions. The new email workflow is draft-first, uses a unique approval ID, and defaults to a simulation. I would improve the prototype by indexing more listings without exceeding API quotas, verifying the full required RAG source set, using more representative comparable sales, and testing the final deployment with a strictly authenticated sender identity.

Before submitting, update this reflection with the actual results of your final WhatsApp and email tests, what you personally learned, and any limitations. Do not claim that the live final integration or email sending succeeded unless you verified it.
