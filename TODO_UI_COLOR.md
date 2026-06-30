# UI Color/Theming Upgrade - TODO

- [x] Cache-bust CSS link in `index.html` (style.css?v=...)
- [x] Remove/replace visible “AI” text in `index.html` (header + chat avatar + chat title)
- [x] Switch theme toggle from `light-mode` to `dark-mode` in `index.html`
- [x] Update injected CSS theme selector in `app.js` (`body.light-mode` -> `body.dark-mode`)
- [ ] Update `style.css` to use required palette + light-first limited design
  - [ ] Add required `:root { --primary... }` block at top of `style.css`
  - [ ] Set html/body background to `var(--bg)` and remove dark/tím backgrounds
  - [ ] Redesign sidebar/header/cards/chat wraps to white/light with border + subtle shadows
  - [ ] Replace/neutralize old dark gradients and `backdrop-filter` heavy usages to save pin
  - [ ] Ensure “dark-mode” still uses limited + sang trọng (no tím/đen nền chính)
- [ ] Remove/adjust heavy animated background blobs for pin saving
- [ ] Replace remaining “AI” occurrences across JS/HTML (books hero: “Đồng bộ AI”, insight: “Học cùng AI”, etc.)
- [ ] Test locally + redeploy Render
