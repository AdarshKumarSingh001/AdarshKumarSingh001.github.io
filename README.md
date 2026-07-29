# VLSI / RTL Portfolio

A dark, custom-coded ECE portfolio built with plain HTML/CSS/JS — no framework,
no build step. The centerpiece is a **Waveform Explorer**: a real canvas-based
timing-diagram renderer (not a screenshot or embed) that pairs a project's
RTL/SystemVerilog code with its actual simulated waveform.

## Files
```
index.html            — main portfolio: structure & content
style.css              — dark theme, layout, responsive rules
data.js                 — all 9 explorer projects: code, waveform data, descriptions
script.js               — waveform renderer, code highlighter, tabs, nav
rv32i-processor.html — standalone capstone project page (self-contained, own styles/script)
README.md            — this file
```

Everything runs from static files. Open `index.html` directly in a browser
to preview locally, or serve it with `python3 -m http.server`.

`rv32i-processor.html` is linked from the "Capstone" section on the main
page and opens in a new tab. It's fully self-contained (its own `<style>`
and `<script>`, no shared CSS/JS) so it can be copied out and reused on
its own if you ever want to submit it separately.

## Before you publish — personalize these
1. **Contact section** (`index.html`, near the bottom, `id="contact"`) —
   already wired to your real email, GitHub, and LinkedIn. If you add a
   resume PDF later, drop `resume.pdf` next to `index.html` and add a link
   back into `.contact-links` the same way the other three are written.
2. **Project links**: each project card currently opens the in-page Waveform
   Explorer. If you want cards to also link out to real GitHub repos, add an
   `repo: "https://github.com/you/project"` field to any project object in
   `data.js` and a matching `<a>` in the card template in `script.js`.
3. **Bio**: the About section text is written in first person for
   Adarsh Kumar Singh — edit the copy in `index.html` under `id="about"`
   to match your own background if this is being reused.
4. Favicon is an inline SVG chip glyph — no extra file needed.

## Deploying for free

### GitHub Pages
1. Create a new GitHub repo (e.g. `yourname.github.io` for a root domain,
   or any repo name for a project page).
2. Push these files to the repo's default branch:
   ```
   git init
   git add .
   git commit -m "Portfolio"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
   git push -u origin main
   ```
3. In the repo: **Settings &rarr; Pages &rarr; Source** &rarr; select
   `main` branch, `/ (root)` folder &rarr; Save.
4. Your site is live at `https://YOUR_USERNAME.github.io/YOUR_REPO/`
   (or `https://YOUR_USERNAME.github.io/` if the repo is named
   `YOUR_USERNAME.github.io`).

### Vercel
1. Push the folder to a GitHub repo (steps 1–2 above).
2. Go to vercel.com &rarr; **Add New Project** &rarr; import the repo.
3. Framework preset: **Other** (static site). No build command needed.
4. Deploy — Vercel gives you a `*.vercel.app` URL immediately, plus you
   can attach a custom domain for free.

### Netlify
1. Go to app.netlify.com &rarr; **Add new site &rarr; Deploy manually**.
2. Drag the whole project folder into the upload area — done, no repo
   required (though connecting a GitHub repo gives you auto-redeploys
   on every push).

## Why this approach (vs. a portfolio builder)
- **Real interactivity**: the waveform viewer is actual canvas code that
  parses a wave grammar and draws bus/bit lanes — recruiters who check the
  source (`view-source:` or the repo itself) see real logic, not a template.
- **It doubles as a code sample**: the repo itself demonstrates JS
  fundamentals (DOM, canvas, event handling, tokenizing for the syntax
  highlighter) without any dependency.
- **Zero cost, zero lock-in**: static files deploy identically to GitHub
  Pages, Vercel, or Netlify, and you always own the source.

## Extending it
- Add a 10th project by adding one object to the `PROJECTS` array in
  `data.js` — the tab, card, waveform, and code panel all generate from
  that data automatically.
- Swap the wave grammar in `data.js` for more detail: `'0'/'1'` = bit
  level, `'x'` = unknown, `'.'` = hold, digits `2`–`9` = "take the next
  value from this signal's `data[]` array" for bus lanes.
