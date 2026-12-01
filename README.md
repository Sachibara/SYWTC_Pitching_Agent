# SYWTC Pitching Agent

Private Base44 application in Ashley’s Workspace.

## Development

Use Node 22.12 or newer. Run `npm ci`, `npm test`, and `npm run build` at the repository root. The production app ID is public. To target a different test app, copy .env.example to .env.local and set its ID there.

The frontend starts at index.html and app.js. Backend function sources and entity schemas are under base44/. Configure provider credentials in this app’s Base44 secrets. Use the linked Base44 CLI project to deploy verified changes.

## Integration setup

The client supplies a public brief. Research uses PERPLEXITY_API_KEY if present or Base44’s internet-enabled AI. Results and saved briefs are kept in server-only entities and filtered by authenticated user ID. The lead-draft action combines the speaker brief, organizer source and evidence. PENNY_APPROVED_GUIDE supplies the approved process; drafts are labeled “General draft” until calibrated.

Daily opportunity discovery is configured in the company workspace. An hourly Eastern-time workflow checks enabled briefs; the worker attempts up to three eligible briefs per invocation and skips already saved owner/brief/day combinations. Clients explicitly opt in, can pause, and can read recent results. The scheduled worker authenticates Base44's workflow-creator admin session. Its tracked definition contains no credentials. Runs can incur AI provider charges.

Set INSTANTLY_CLIENT_CONNECTIONS to a server-only JSON mapping keyed by Base44 user ID. Assign each client a dedicated provider workspace and credentials. apiKey and listId enable domain availability checks and staging. Live enrollment also needs campaignId, warmedInboxes, allowedJurisdictions, postalAddress and unsubscribeText. Verify sender domain authentication and reputation, capacity and consent or other applicable basis before activation. The managed campaign must be active with at least two explicit approved senders, warm-up enabled, positive inbox limits and pacing, a daily limit of 500 or less, stop-on-reply and the unsubscribe header. Every active variant must contain the personalization placeholder, configured sender address and opt-out instruction. Instantly performs duplicate/blocklist checks. The client separately confirms delivery for each reviewed recipient. Provider delivery, suppression, domain checkout, and warm-up still need an authorized end-to-end test. Domain and mailbox purchases take place in the client’s Instantly workspace. No order or recipient enrollment was performed during these release tests.

