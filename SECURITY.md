# ScamSafe security checklist

Done in the site code
- Content-Security-Policy (meta tag + `_headers`): the inline app script is authorized by SHA-256 hashes instead of `unsafe-inline`; the policies include source and browser-normalized script hashes. Only the listed first-party and required service origins are allowed. Plugins and base-tag tricks are blocked. Recompute both hashes in both policies whenever the inline app script changes. Inline styles remain enabled because the current app uses them.
- The Supabase JavaScript client is pinned in the npm lockfile and bundled into the first-party build; the browser no longer loads it from a third-party script CDN.
- HTTPS, MIME-sniffing, framing, referrer, cross-origin resource, and legacy cross-domain protections are set in `_headers`; the hosting provider must actually apply that file.
- The online visitor badge uses temporary random Supabase Realtime presence keys and records no names or account details. It is an approximate count, not an access-control or abuse-prevention feature.
- Referrer answers remain in the visitor's browser; no referral answer is sent to the server.
- No phone-number auto-linking.
- Client-side login lockout after 5 wrong passwords (slows guessing; not a substitute for server limits).
- Guest ScamSafe AI is protected by database-enforced per-IP and project-wide rate limits. The edge function hashes network addresses with a server-only HMAC salt, keeps hashes for up to seven days, and caps requests before calling OpenAI or Google Gemini. Users may optionally provide a provider API key; it is passed only with their AI request and is not stored by ScamSafe. Never place the project's provider keys, rate-limit salt, or service-role key in browser code.
- Course lessons, arcade games, certificates, and the PC-building lab require sign-in; private account and community data remain protected.
- New account and password-reset flows require at least 10 characters; existing accounts can still sign in with their current password. Set the same minimum in Supabase Auth.
- All user-supplied text is already escaped before display; gift notes are fixed text.

Do these in Supabase / hosting (a browser page cannot enforce them)
1. Row Level Security ON for every table and storage bucket; test with a second account.
2. In Supabase Auth password settings, set the minimum password length to 10 to match the website's signup and password-reset forms. Enable leaked-password protection. Integrate a supported CAPTCHA widget with the website's Auth requests before enabling CAPTCHA in Supabase; without the CAPTCHA token, sign-up or sign-in requests can fail.
3. Auth > Rate limits: keep email/OTP/sign-in limits low.
4. Never put the service_role key in this page (only the publishable key is there now).
5. Apply `supabase/migrations/20261217_scamsafe_chat_rate_limits.sql` before deploying guest AI. Set `CHAT_RATE_LIMIT_SALT` as an Edge Function secret and deploy only `scamsafe-chat` with JWT verification disabled; the function must keep validating optional user sessions and enforcing its rate-limit RPC. Do not disable JWT verification for private functions.
6. Host with HTTPS and apply `_headers` (Netlify / Cloudflare Pages). On other hosts copy these headers into the server config. `frame-ancestors 'none'` is already in `_headers`; it cannot be set from a meta tag.
7. Turn on MFA/passkeys for the Supabase and hosting admin accounts.
8. XP is stored in the browser and synced, so a determined user can edit it. Treat XP as for fun, never for anything of value. For real protection, award XP in a Supabase function.

## Safe security testing

1. Get written authorization and test only a local build or a staging site you control. Never run scans against production or third-party services without explicit permission.
2. Use a separate Supabase staging project with synthetic accounts and data. Do not copy production credentials or personal data into the test environment.
3. Before testing, run `npm ci`, `npm audit`, and `npm run build`. Review and resolve dependency advisories; do not use `npm audit fix --force` without checking for breaking changes.
4. Start with a passive OWASP ZAP baseline scan against the exact local or staging origin. Keep its scope limited to that origin and avoid crawling routes that submit data.
5. In staging, verify access controls with two test accounts: confirm each account can access only its own private data, and that unauthenticated requests cannot read or change private records. Keep active tests low-rate and non-destructive.
6. Do not brute-force credentials, stress-test availability, enumerate real users, upload harmful files, or use live scam links. Record findings with sanitized evidence, then delete test accounts and data.
