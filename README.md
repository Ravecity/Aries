# Aries Corp: practice crypto trading (play money)

A static site for learning to trade with play money at live prices. Nothing here is real money.

| File | What it is |
|---|---|
| `index.html` | Landing page |
| `login.html` | Log in or create an account (demo mode) |
| `app.html` | User dashboard: portfolio, trades, add funds, AI tutor, profile |
| `admin.html` | Admin console preview (sample data, not linked from public pages) |
| `legal.html` | Terms, privacy, risk disclosure (drafts for legal review) |

## Publish on GitHub Pages

1. Create a new repository on GitHub (for example `aries-corp`), public.
2. Upload every file in this folder to the root of the repository.
3. Go to **Settings > Pages**. Under **Build and deployment**, choose **Deploy from a branch**, pick `main` and `/ (root)`, then Save.
4. After about a minute the site is live at `https://YOUR-USERNAME.github.io/REPO-NAME/`.

Using git instead:

```bash
git init
git add .
git commit -m "Initial site"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/REPO-NAME.git
git push -u origin main
```

## Before you go live

- [ ] Replace the placeholder `support@ariescorp.example` in `app.html` and `legal.html`.
- [ ] Add your Google client ID to `GOOGLE_CLIENT_ID` in `login.html` and add your Pages address as an authorised origin. Until then the Google button shows a "not set up" message.
- [ ] Have a lawyer review `legal.html`.
- [ ] Decide whether to publish `admin.html`. It shows sample data only and has no real access control, because a static page cannot enforce one.

## Known limits

This is a static site with no server. Sign-in does not check passwords. Practice data lives in each visitor's own browser. The AI tutor uses prepared answers. Real accounts, saved data, a real tutor and a working admin console need a backend such as Supabase.
