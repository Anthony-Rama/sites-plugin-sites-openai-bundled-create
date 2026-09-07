# Security, Privacy, and Accessibility Review

## Threat model

The current system handles public Destiny profile information and a private application API key. It does not request Bungie OAuth grants or expose mutation endpoints.

Primary risks are secret disclosure, upstream abuse, injection, excessive retention, cross-site script execution, and operational logging of sensitive values.

## Implemented controls

- The Bungie key exists only in environment configuration and the server-side `X-API-Key` header.
- `/api/config` reports a boolean configuration state, never the key value.
- Membership types, membership IDs, Bungie names, and request size are validated and bounded.
- Bungie-backed search and profile routes enforce a per-client request budget and return `429` before automated traffic can exhaust the upstream quota.
- SQLite/D1 access uses prepared statements and bounded query limits.
- Upstream requests have timeouts and controlled error messages.
- A strict same-origin Content Security Policy allows scripts and styles only from the application.
- Audit metadata is allowlisted and tested to drop arbitrary fields such as API keys and payload objects.
- Snapshots contain selected public metrics and have per-profile retention caps.
- Audit write failures and database outages do not block read-only profile access.

## Accessibility

- Major surfaces use landmarks and named regions.
- Dashboard views use `tablist`, `tab`, and `tabpanel` semantics.
- Tabs support Left and Right Arrow keyboard navigation and maintain `aria-selected` and roving `tabindex` state.
- A skip link moves keyboard users directly to the dashboard.
- All status changes use polite live regions.
- Progress visualizations include text summaries, tooltips, and a snapshot list rather than relying on color alone.
- Native progress elements expose meter values to assistive technology.
- Focus indicators are visible, layouts reflow on mobile, and reduced-motion preferences are respected.

## Production extensions

Before adding private Bungie data or account actions:

1. Implement OAuth Authorization Code flow with state and PKCE.
2. Encrypt refresh tokens at rest and restrict token access to the server boundary.
3. Add authenticated ownership checks to snapshot history.
4. Apply per-user and per-IP rate limiting.
5. Add user-controlled deletion and a documented retention policy.
6. Run automated WCAG testing and a manual screen-reader review in CI/release checks.
