# thecode website — to-do (feature/full-website)

Production branch = `feature/full-website` (full multi-page site). Served on Coolify, Cloudflare CDN in front.
Scroll-branch WIP (footer/menu/meta/thecode1 opt) is preserved in `git stash@{0}` — superseded, port only if useful.

## Client requests (Micaelle, 21/06)
- [x] Trocar e-mail para **we@thecode.art** (contact.html) + bot-scrape protection via JS assembly (.js-email in header.js)
- [~] Atualizar a section "about" — cleaned to a working version (removed FILL-IN scaffolding); copy kept for Micaelle to review. Team section flagged as TODO (pending content).
- [ ] Revisar as descrições e mídias dos projetos (projects/*/*.mdx) — will extract current descriptions into a review doc for Micaelle to annotate
- [~] Atualizar o rodapé com informações relevantes — Instagram URL = https://www.instagram.com/thecode.art/ ; NEED other social URLs (Vimeo? LinkedIn? Behance?) and whether to add email to footer. Apply across all 6 pages after media agent finishes.

## Media optimization — DONE for referenced assets (served payload ~91MB -> ~25MB)
- [x] Scoped to the ~14 files actually referenced by the 6 pages (the ~1.2GB of huge unreferenced master videos left untouched)
- [x] Hero/brand videos re-encoded: H.264 .opt.mp4 + VP9 .webm + poster, audio stripped, faststart (thecodefinal_loop 32M->13M webm; kaleidoscope 14M->7.3M; 3 Heineken clips sub-1M)
- [x] 7 grid GIFs -> muted autoplay-loop MP4 (~32M -> ~2M total; mp4-only since webm was larger for these)
- [x] 2 festival JPGs (3000-6000px) -> resized WebP, max 2560px (3.2M/6.5M -> 408K/472K)
- [x] HTML refs updated with <picture>/<source> fallbacks across index/brands/artistic/festivals; all 60 refs verified to exist
- [ ] Content-hash (fingerprint) optimized filenames so immutable caching is safe (deferred)
- [ ] Exclude master videos/.mov/original GIFs+JPGs from the deploy image via .dockerignore

## Hosting / deploy (Coolify + Cloudflare)
- [ ] Cloudflare: keep origin cert sorted FIRST (Origin CA cert + Full strict) to avoid the LE/port-80 renewal break, then set DNS record to Proxied
- [ ] Enable Brotli, HTTP/3; add Cache Rule for media -> Cache Everything, long edge TTL
- [ ] nginx config for Coolify: Cache-Control tiers (immutable media/fonts/img, no-cache HTML), gzip text only, MIME types webp/webm
- [ ] Dockerfile (nginx:alpine) + .dockerignore (exclude master MOV/PNG, .git, TODO.md, node bits)
- [ ] Verify CF-Cache-Status: HIT and Accept-Ranges: bytes on video

## Quality / cleanup
- [ ] License the Saans font — currently SaansTRIAL-* (trial, not valid for production)
- [ ] Port the mobile-menu touch fix + meta description from the scroll-branch stash if header.js doesn't already cover it
- [ ] Add prefers-reduced-motion fallback
- [ ] Replace placeholder README
- [ ] Remove unused local libs if applicable (js/p5.js, js/p5.sound.min.js if loaded from CDN)
