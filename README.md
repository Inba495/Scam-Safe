# ScamSafe

ScamSafe is an interactive learning site for cybersecurity, scam awareness, AI literacy, and cloud safety. It includes a phishing inbox simulator, decision-based scenarios, browser/device read-aloud controls, a voice-cloning safety exercise, official CISA alert headlines, a local polynomial graphing and solving workspace with editable value tables, and a personalized printable certificate for each learning path after all of its lessons are completed.

## Run locally

Requirements: Node.js `>=22.12.0` and npm.

```powershell
npm install
npm run dev
```

Open the local URL printed by Vite. Create a production build with:

```powershell
npm run build
```

The static production output is written to `dist/`.

## Supabase setup

Authentication, progress sync, community chats, and private feedback use Supabase. Follow [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) and apply only the SQL sections for features you enable. The browser uses a Supabase publishable key; never put a Supabase service-role key, provider secret, or other privileged credential in browser code.

If you already enabled People and Chats before the November 2026 community update, apply the community upgrade migration in the setup guide to backfill older accounts and enable unblock and private chat-image features. Apply the group-chat migration afterward to enable named group chats.

Users can optionally register a passkey for passwordless sign-in. Passkeys use Face ID, Windows Hello, a device PIN, or a security key; ScamSafe does not access or store face images or biometric templates. Enable and configure passkeys for your site origin as described in [SUPABASE_SETUP.md](./SUPABASE_SETUP.md).

The feedback form requires the **Private site feedback** SQL section. Feedback is available to signed-in users and is private to the Supabase project administrators; it is not shown publicly.

## Privacy and external services

- The chatbot offers a built-in FAQ mode with instant prepared answers, plus ScamSafe AI for guests and signed-in users. ScamSafe AI supports OpenAI and Google Gemini through a rate-limited Supabase Edge Function. Users can provide a provider API key in chat settings; it stays in page memory for that tab and is not saved by ScamSafe. API access does not require a paid ChatGPT/Gemini chat subscription, but provider free quotas, billing, and limits vary. See the in-app Privacy Policy before using ScamSafe AI.
- Community messages and private feedback are stored in Supabase when those features are configured.
- The Math Lab graphs and numerically solves polynomial expressions through degree 512. Its editable expressions and tables are saved in the current browser's local storage; math work is not sent to ScamSafe services.
- The home page requests public CISA cybersecurity advisories through a read-only Supabase Edge Function. Deploy `scamsafe-alerts` as described in [SUPABASE_SETUP.md](./SUPABASE_SETUP.md); if the feed is unavailable, the page reports the problem and links to official agency pages.
- Read-aloud and example voice clips use browser/device speech synthesis; available voices depend on the device.

## Contributing

Read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening an issue or pull request. Never include real scam victims' personal details, credentials, or live malicious links in examples.

## Publish with GitHub Pages

If you have run out of Netlify credits, you can host the static site on GitHub Pages instead; the existing GitHub Actions workflow builds and publishes it without relying on Netlify. GitHub Pages hosts the website only, so Supabase remains responsible for sign-in, chat, and storage.

The GitHub Actions workflow in `.github/workflows/pages.yml` builds the Vite app and publishes `dist/` to GitHub Pages. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**. Push the project to the `main` branch (or change the workflow trigger to match your default branch); then check the **Actions** tab for the deployment result. The published URL is shown under **Settings → Pages**.

Do not publish the source folder directly as a Pages branch: Vite must build the app first so its scripts, styles, and asset paths work on a project site such as `https://OWNER.github.io/REPOSITORY/`. Netlify is optional; you only need one hosting provider.

The canonical site URL, sitemap, and robots.txt use `https://scamsafelearning.org/`. Point the domain's DNS and hosting configuration at the deployed site and verify HTTPS with the hosting provider. The checked-in passkey configuration targets `scamsafelearning.org`; update Supabase Auth's hosted passkey RP ID/origin and allowed redirect URLs to match before relying on passkeys there. Existing passkeys registered for the GitHub Pages domain do not work on the new domain; email/password and email-code sign-in remain available.

No license is included yet. Until the authors choose and add a license, public visibility alone does not grant permission to reuse, modify, or redistribute the source.
