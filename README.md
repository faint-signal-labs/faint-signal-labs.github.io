# Faint Signal Labs

Static landing page and brand asset kit for **Faint Signal Labs** — an independent product lab surfacing and managing subtle information that impacts your costs and investments.

![Faint Signal Labs](assets/brand/og-image.png)

## Brand Assets (`assets/brand/`)

All logos and the social card were designed with Nano Banana around our **Oscilloscope Strata** mark on deep obsidian (`#08090E`) with mint-teal (`#2DD4BF`) and crisp white (`#F8FAFC`) signal accents.

| Asset | File | Use |
| --- | --- | --- |
| GitHub Org Avatar | `assets/brand/github-org-avatar.png` | Upload in GitHub Organization → **Settings → General → Profile picture** (512×512 PNG) |
| Transparent Emblem | `assets/brand/logo-mark-transparent.png` | Website header, footer, dark/light overlays, README badges (512×512 transparent PNG) |
| High-Res Master | `assets/brand/logo-1024.png` | Print / high-DPI exports (1024×1024 PNG) |
| Social Preview (OG) | `assets/brand/og-image.png` | Open Graph / Twitter card & GitHub repo social preview (1280×720 PNG) |
| Favicons | `favicon.ico`, `assets/brand/favicon-32.png`, `assets/brand/favicon-16.png`, `assets/brand/apple-touch-icon.png` | Browser tabs & iOS home screen icons |

*(Earlier design explorations are archived in `assets/concepts/` and can be removed before publishing if you prefer a minimal repo.)*

## Deploying to GitHub Pages

Zero build step required — pure static HTML, CSS, and vanilla JavaScript.

1. **Repository**: Published at `https://github.com/faint-signal-labs/faint-signal-labs.github.io` and served at `https://faint-signal-labs.github.io`.
2. **GitHub Org Avatar**: Upload `assets/brand/github-org-avatar.png` under your org's **Settings → General → Profile picture**.
3. **Org Overview README**: Create a public repo named `.github` inside `faint-signal-labs` and copy `github-org-profile-README.md` to `profile/README.md`.

## Setting Up Your GitHub Organization Profile

- **Avatar**: Upload `assets/brand/github-org-avatar.png` under your org's **Settings → General**.
- **Org Overview README**: Create a public repo named `.github` inside your org and copy `github-org-profile-README.md` to `profile/README.md`.

## Local Preview

```bash
python3 -m http.server 8080
```
Then open `http://localhost:8080`.
