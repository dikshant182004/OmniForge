# MEGA PRODUCT MASTER BUILD PROMPT
## Reverse-engineering spec: Jellykit (jellykit.site) + HellyYeah (hellyeahpdf.vercel.app) → one superior local-first toolbox

> Copy everything below the line into your AI coding agent (Cursor / Claude Code / v0 / Bolt / GLM).
> Working name: **OmniForge** — swap in your real brand before shipping.

---

# ROLE & MISSION

You are a senior full-stack product engineer. Build **OmniForge**, a production-grade, local-first, browser-based mega toolbox that merges and surpasses two existing products:

1. **Jellykit** (jellykit.site) — 546 unique tools across 12 categories (Images 99, PDF 61, Data 38, Developer 134, Text 68, Design 45, Files 17, Utilities 91, Business 32, Social 33, Security 36, Media 41 — popular tools are cross-listed across categories so the counters sum to 695 rows), full PWA with offline mode, per-tool SEO pages with FAQs.
2. **HellyYeah** (hellyeahpdf.vercel.app) — 8 Studios (PDF 52, Image 12, Video 11, Audio 6, Product 2, Design 1, File Utilities 1, Workflow 1 — studio counters sum to 86, plus Fill PDF Forms and Redact PDF from the homepage for 88 total) with on-device AI (background removal, 2×/4× upscaling, object removal/inpainting, speech-to-text, OCR, auto subtitles), a multitrack Video Editor, a Podcast Editor, a Workflow Builder with 6 templates, and encrypted P2P WebRTC file sharing.

The goal: **offer everything both offer — better, more advanced, with a unique UI and an SEO/AEO/GEO engine neither has.**

# NON-NEGOTIABLE PRINCIPLES (the Local-First Covenant)

1. **100% client-side processing.** Files are read as ArrayBuffer/Blob and processed with JavaScript, WebAssembly and Web Workers in the user's browser. No uploads, no API routes for processing, no third-party trackers.
2. **No account required.** Anonymous-first. Optional sign-in only for opt-in cloud sync (E2E-encrypted) — never required to use any tool.
3. **No watermark, no daily limits, no paywall on any core tool.**
4. **PWA + full offline.** Service worker precaches the app shell and engine WASM; after first visit every tool works offline. Installable (manifest with icons, standalone display).
5. **Privacy Center page** explaining exactly what is stored (IndexedDB: favorites, recents + thumbnails, preferences, explicitly saved projects), with a one-click "Erase all local data" button and live storage usage.
6. **Sanitize untrusted input**: SVGs stripped of scripts/external refs; Markdown preview blocks remote images unless explicitly allowed; any rendered HTML sandboxed.

# TECH STACK

- **Next.js (App Router) + TypeScript + Tailwind CSS**, deployed as static/edge (no server functions needed for tools).
- **Engines (WASM/JS), pick per task**: pdf-lib + pdf.js (view/render), qpdf-wasm (encrypt/decrypt), MuPDF/PDFium or EmbedPDF (heavy PDF), LibreOffice WASM (Office ⇄ PDF), Tesseract.js or PaddleOCR WASM (OCR), jsPDF/pdfmake (PDF generation), ExifReader (EXIF), Squoosh libs / Canvas + OffscreenCanvas (image), FFmpeg.wasm (video/audio heavy lifting), WebCodecs (fast video/audio where supported), uikit/mediabunny or custom (multitrack timelines), JSZip (ZIP), transformers.js + ONNX Runtime Web (AI: remove-bg model, upscaler, inpainting, Whisper speech-to-text), Trystero or custom WebRTC (P2P share), React Flow (workflow canvas), Shiki (code highlighting), sql.js (CSV→SQL preview), cron-parser, marked + DOMPurify (Markdown), bip39-style wordlists (passphrases), Web Crypto API (SHA, AES-256-GCM, RSA/ECDSA/Ed25519 keygen, TOTP).
- **State/storage**: IndexedDB (files, projects, history) + localStorage (preferences, theme). No server DB.
- **Analytics**: self-hosted, cookieless, no-IP (Umami or Plausible) — and nothing that sees file content.

# INFORMATION ARCHITECTURE

## Global shell
- **Command palette (⌘K/Ctrl+K)**: fuzzy tool search + file open (⌘O) + clipboard paste (⌘V) + natural-language "I want to..." routing.
- **Universal Drop Zone**: drag ANY file (image, PDF, CSV, JSON, ZIP, text, audio, video, SVG, font, docx/pptx) onto any page → detect type → route to the right tool, with "what can I do with this?" suggestions.
- **Left rail navigation**: Studios + Categories (collapsible to icons), Recent, Favorites (star any tool), Workflow, Settings.
- **Dashboard (home)**: hero with local-first promise, quick actions grid, recent files, pinned favorites, "most used" curated (NOT usage-tracked — editorially curated), trending searches.
- **Per-tool page**: single-purpose, distraction-free workspace; breadcrumbs; live preview; batch toggle where applicable; output options; download / send-to-another-tool handoff.

## The 13 Mega-Studios (merged taxonomy)
1. **Document Studio** — all 61 Jellykit PDF tools + all HellyYeah PDF capabilities incl. Scan Document (camera scanner with edge detection) and OCR PDF, plus Office⇄PDF (DOCX/PPTX/XLS ⇄ PDF via LibreOffice WASM), repair, overlay, posterize, booklet, Bates, redact-secure, compare-with-word-diff. Target: **120+ tools**.
2. **Image Studio** — Jellykit's 99 image tools + HellyYeah's AI trio (Remove Background, Upscale 2×/4×, Remove Objects/inpainting) + Passport Photo, Collage Maker, Image→SVG tracer, layered Image Editor. Target: **110+ tools**.
3. **Video Studio** — compress, convert (MP4/WebM/MOV/MKV/AVI), trim/crop frame-accurate, merge, speed 0.25×–4×, rotate/flip, resize, social-format reframing (Reels/Stories/YouTube/X with blur-fit or focus-point crop), GIF export, frame/thumbnail extraction, **multitrack timeline Video Editor** (clips, images, titles, music, crossfades) and **Automatic Subtitles** (on-device speech-to-text → edit cues → SRT/WebVTT export or burn-in). Target: **30+ tools**.
4. **Audio Studio** — compress/convert (MP3/M4A/OGG/WAV/FLAC/WebM), waveform trim/merge with fades, silence removal, volume, normalize, pitch/tempo (keep-pitch), reverse, stereo⇄mono, joiner, tone/noise/binaural/DTMF/metronome, **Speech-to-Text with timestamps**, **Noise Reduction (before/after A/B)**, **Podcast Editor** (multitrack, leveling, ducking, chapters, transcript, audiograms). Target: **35+ tools**.
5. **Data Studio** — CSV Studio (profile/clean/chart/export), JSON Studio (format/validate/tree/transform), CSV analyzer/cleaner/charts, JSON⇄CSV⇄SQL⇄TypeScript⇄YAML⇄TSV matrix, JSONPath, JSON Schema inference, mock data generators, statistics calculators. Target: **45+ tools**.
6. **Developer Studio** — all 134 Jellykit developer tools (formatters, encoders/decoders, JWT sign/verify, HTTP client, cURL⇄code converters, regex suite, git/semver helpers, subnet/CIDR, chmod, playgrounds, key generators, TOTP, hex viewer). Target: **140+ tools**.
7. **Design Studio** — color picker/palettes/gradients, contrast checker, glassmorphism/neumorphism/neo-brutalism generators, buttons/blobs/shadows, type scale, font pairing/preview, SVG suite (viewer/optimizer/inspector/to-PNG), CSS playground, **Design Editor** with 12+ social templates (clean screenshot, product launch, OG card, YouTube thumbnail, App Store, Chrome Web Store, IG post/story, code snippet, quote card, changelog), device mockups, code-to-image. Target: **60+ tools**.
8. **Text Studio** — markdown editor/preview/⇄HTML, cleaners, counters/analyzers, case converters, diff, find/replace (regex), fancy Unicode text, redactor, encrypt/decrypt text. Target: **70+ tools**.
9. **Business Studio** — invoices (incl. GST/tax modes), receipts, quotes, purchase orders, credit notes, packing slips, expense reports, timesheet→invoice, break-even/margin/markup/ROI/ROAS/CTR/CPM/CPC calculators, POS billing, cheque writer, UTM builder. Target: **40+ tools**.
10. **Social Studio** — per-platform image templates with exact sizes + safe areas (IG post/story, X post/header, LinkedIn post/banner, YouTube thumbnail/banner, OG image), character counters per platform, caption/hashtag/line-break formatters, thread splitter, meme generator, profile picture maker. Target: **35+ tools**.
11. **Utilities Hub** — unit converters, financial calculators (compound, SIP, loan/EMI/mortgage, inflation), date/time tools (world clock, time zones, working days, countdowns, Pomodoro, stopwatch), QR/barcode generators+scanner, random generators, dice, health calculators, tone/noise generators. Target: **95+ tools**.
12. **Security Vault** — password/passphrase/PIN generators with entropy meters, secret keys, file hashing, encrypt/decrypt file (AES-256-GCM) and text, EXIF view/strip, secure PDF redaction, PDF lock/unlock/permissions, 2FA TOTP, SSH/RSA/Ed25519 key generators, JWT inspect/sign. Target: **45+ tools**.
13. **Product Studio** — Screen Recorder (screen/window/tab + webcam + mic, backgrounds, zooms, webcam bubble, captions → MP4/GIF), Device Mockups (phone/tablet/laptop/monitor/browser frames).

Plus three cross-cutting systems (below): **Workflow Engine**, **AI Copilot**, **Share & Collab**.

# CROSS-CUTTING SYSTEMS (our differentiators)

## A. Universal Workflow Engine (surpasses HellyYeah's PDF/image-only builder)
- Visual canvas (React Flow): chain ANY tools across ANY studio (e.g., Scan → OCR → Merge → Watermark → Compress → ZIP; Photos → Resize → Remove-bg → PDF).
- Batch mode: run a workflow on many files at once; per-file progress; error isolation.
- Conditionals (if PDF encrypted → unlock with provided password), loops over folder input, output naming patterns.
- Templates shipped at launch (≥12): the 6 HellyYeah ships (merge→compress, scan cleanup, number & watermark, photos→resize→PDF, protect a batch, clean photos) + OCR→searchable archive, video → subtitles → GIF clip, podcast → noise-reduction → transcript, images → remove-bg → web export, CSV → clean → charts → PDF report, batch encrypt.
- Save workflows locally (IndexedDB); export/import workflow JSON; shareable workflow permalinks (?wf=... encoded, no server data).

## B. AI Copilot (on-device, privacy-preserving)
- **Tool discovery**: user types a goal in plain language ("make this scanned PDF searchable and small") → copilot proposes a tool chain → one click runs it as an ad-hoc workflow.
- **AI toolset (all local, one-time model download, cached)**: background removal, 2×/4× upscale, object removal (inpainting), OCR, speech-to-text (Whisper-class, multilingual), auto subtitles, noise reduction, upsert later: smart crop, super-compress. Graceful fallback message when a model is unavailable offline; show model size before download; remember choice.
- **Generate helpers** (offline where possible, no user data sent): regex from description, cron from description, SQL from description, color palette from mood, invoice line items from text — implemented as deterministic templates + optional LLM API the USER can connect with their own key (never ours).

## C. Output Handoff ("pipeline mode")
- Every tool's result can be: downloaded, opened in another compatible tool ("Send to..."), pushed into the current workflow, or shared (P2P / encrypted link).
- No forced download-re-upload between steps. Show the pipeline trail (breadcrumb of applied steps, undoable).

## D. Share & Collaborate
- **P2P File Share** (WebRTC, encrypted, QR-code pairing, room relays only pass signaling, files never relayed).
- **Share for Review**: generate a self-contained encrypted "review file" (PDF+comments or image+annotations) the reviewer opens on the same site after entering a passphrase — no server storage.
- **Collab Whiteboard** (P2P, planned phase 4).
- Public share links only for explicitly-marked PUBLIC outputs (e.g., a generated OG image) — user opt-in.

# UI/UX SYSTEM — unique identity (do NOT copy either product)

Jellykit is warm-cream playful; HellyYeah is neutral-gray minimal. **We build "Aurora Lab"**:

- **Palette**: deep space navy (#0B1220) + aurora gradient accents (electric cyan #22D3EE → violet #8B5CF6 → magenta #EC4899 used sparingly for focus/progress/empty states), neutrals slate. Light mode: paper white (#FAFBFF) with the same aurora accents. Full tokens for light/dark/high-contrast.
- **Layout**: bento-grid dashboard (variable card sizes, breathing whitespace), left icon+label rail (collapsible), sticky studio headers, zero-jump lazy layouts.
- **Surfaces**: frosted glass panels over subtle aurora mesh background (rendered as cached canvas/CSS, no heavy assets), crisp 1px borders, soft depth shadows.
- **Type**: Inter/Geist for UI, JetBrains Mono for code/IDs, one expressive serif (Instrument Serif) only for big studio headlines. Fluid type with clamp().
- **Motion**: 150–250ms ease-out micro-interactions; tool cards lift on hover with aurora rim-light; progress rings for processing; skeleton shimmers; reduced-motion respected.
- **Density modes**: Comfortable / Compact (power users) toggle.
- **Accessibility**: WCAG 2.2 AA minimum, full keyboard navigation, focus-visible aurora outlines, screen-reader labels on every control, color-blind-safe chart palettes.
- **Signature elements**: (1) "Local-first badge" pulsing dot on every tool page ("Processing on this device"); (2) drag-anywhere dropzone with aurora ripple; (3) command palette with natural-language mode; (4) pipeline trail chips.
- **Themes**: Light / Dark / System / High-contrast. Density + theme + language persisted.

# PWA, OFFLINE & DOWNLOADS

- manifest.webmanifest (standalone, maskable icons), installable; custom install prompt UX.
- Service worker: precache app shell + all tool route bundles + engine WASM (staged caching with progress); runtime cache for fonts; versioned updates with "Update ready — reload" toast. **After first load, 100% of tools run offline.**
- AI models: one-time download with size shown, cached in Cache Storage/IndexedDB, work offline afterward.
- Downloads always via Blob + browser-native save (File System Access API where available for direct save/open).
- "Keep copies of recent files" opt-in (≤25MB/file) for one-click reopen; recent list stores name/size/type/thumbnail only; Settings can wipe either.

# SEO / AEO / GEO ENGINE (a first-class build module, not an afterthought)

## Per-tool landing pages (programmatic, ~700+ pages at launch)
Every tool gets an indexable route `/tools/<slug>/` with:
1. **Answer-first block** (40–60 words) directly answering "What is/how to X" above the fold (AEO).
2. H1 = tool name + verb pattern ("Merge PDF files online, free & private").
3. **3-step HowTo** (with HowTo JSON-LD).
4. **6–8 FAQ** entries (real questions: pricing? upload? offline? limits? platforms? formats?) with **FAQPage JSON-LD**.
5. Feature bullets, privacy callout, related tools, alternates table ("vs desktop software / vs upload-based sites" — honest, no fake competitor pages).
6. **JSON-LD stack per page**: SoftwareApplication (with offers price 0, applicationCategory, featureList), FAQPage, HowTo, BreadcrumbList.
7. Unique meta title/description per tool; OpenGraph + Twitter cards with auto-generated branded OG images.

## Site-level
- Organization + WebSite (+SearchAction) JSON-LD; sitewide breadcrumbs.
- `llms.txt` at root: markdown inventory of all tools with one-line descriptions + links (for AI crawlers).
- `robots.txt`: allow all incl. AI crawlers (GPTBot, ClaudeBot, PerplexityBot, Google-Extended, etc.) + sitemap.
- Sitemap.xml auto-generated per tool page with priorities; hreflang when multi-language.
- **Comparison/hub content**: `/compare/<task>` pages ("fastest way to compress PDF offline", "merge vs split"), category hub pages with internal links to every tool (silo structure), a public **changelog** and **technical blog** (entity freshness for GEO).
- **GEO tactics**: consistent brand entity (same name/logo/description across site, manifest, OG), statistics page ("N tools, N formats, 0 uploads"), quotable definitions ("<Term> is ..."), schema-complete facts, and content that answers questions in self-contained snippets AI engines can cite.
- Performance = SEO: static generation, image lazy-loading, INP/CLS budgets, 90+ Lighthouse.

# MONETIZATION (built-in from day one, non-intrusive)

- Free forever core; "Buy me a coffee" / GitHub Sponsors / UPI donation links.
- Max 2 tasteful sponsor slots (homepage + one category page), labeled "Sponsored", no tracking pixels, no third-party JS loaded until click.
- Roadmap-ready (not required now): Pro tier for cloud sync + team spaces (E2E-encrypted), never gating local tools.

# BUILD PHASES & ACCEPTANCE TESTS

**Phase 0 — Foundation (week 1–2)**
Next.js app shell, design system tokens, command palette, universal dropzone with type detection, PWA + service worker + offline, Settings (themes/density/language), Privacy Center, IndexedDB layer, analytics (self-hosted), JSON-LD pipeline + sitemap generator.
✅ Accept: Lighthouse ≥95 perf/a11y/SEO; install to homescreen; kill network → all visited tools still work.

**Phase 1 — Core studios (week 3–8)**
Document Studio (merge/split/organize/rotate/compress/lock/unlock/watermark/pages-numbers/OCR/scan/images⇄PDF/text/office⇄PDF), Image Studio (compress/convert/resize/crop/metadata strip + AI remove-bg/upscale/inpaint), Data Studio (CSV+JSON), Text Studio, Developer top-40, QR/barcode, password/passphrase generators.
✅ Accept: end-to-end flows on 100MB files without freezing (workers + progress); every tool page passes FAQPage+HowTo+SoftwareApplication schema in Rich Results test.

**Phase 2 — Editors & media (week 9–14)**
Multitrack Video Editor, Automatic Subtitles, Audio Studio incl. Speech-to-Text + Noise Reduction + Podcast Editor, Screen Recorder, Device Mockups, Design Editor + templates, Screenshot beautifier, social image suite.
✅ Accept: 10-min 1080p export in-browser with progress + cancel; subtitle SRT/VTT round-trips; recorder captures system+mic audio.

**Phase 3 — Workflow + Copilot + breadth (week 15–20)**
Universal Workflow Engine (all types, conditionals, batch), 12 templates, workflow permalinks; AI copilot discovery ("describe task → tool chain"); long-tail tool registry to 700+; comparison/hub content; llms.txt; multi-language UI (i18n, ≥6 languages).
✅ Accept: a 20-file batch workflow with mixed types completes with per-file status; workflow JSON round-trips; copilot turns a goal into a runnable chain for ≥80% of test prompts.

**Phase 4 — Collab & ecosystem (week 21+)**
P2P File Share (QR pairing), Share-for-Review encrypted artifacts, Collab Whiteboard, plugin API for community tools, optional E2E cloud sync, public API/CLI (self-hosted worker).
✅ Accept: P2P transfer of 500MB file between two browsers with no relay payload; review artifact decrypts only with passphrase.

# QUALITY GATES

- Zero tool ships without: worker offloading for >1s jobs, progress UI, cancel button, error surface (memory limits), download + handoff, per-tool SEO page, local-first badge.
- Memory guardrails: stream/chunk large files; warn gracefully when browser limits hit; never lose user data on failure.
- Every AI feature: offline fallback message + model size disclosure + opt-in download.
- Tests: unit tests for pure transforms; Playwright smoke for 30 flagship tools; axe a11y checks in CI.
- Licensing: prefer MIT/Apache-2.0 dependencies; respect AGPL of reference products by **clean-room implementation** (never copy their code — we only replicate capabilities listed here, which are public product features, and we write original code, copy, and design).

---

## APPENDIX A — FULL SCRAPED TOOL REGISTRY (build every one of these, then go beyond)

### From Jellykit (546 tools, 12 categories)
- **Images (99)**: Photo Editor, Screenshot Studio, Image Compressor, Image Converter, Image Resizer, Image Cropper, Image Rotator, Image Metadata, Remove Metadata, Image Optimizer, Batch Resize, Batch Converter, Batch Compressor, Blur & Redact, Pixelate, Image Splitter, Image Combiner, Contact Sheet, Color Extractor, Palette from Image, Image Dimensions, Image Compare, Image Watermark, Image Filters, Image Effects (21), Grayscale, Sepia, Invert Colors, Duotone, Posterize, B&W Threshold, Emboss, Edge Detection, Pencil Sketch, Halftone, Pixelate Image, Colorize, Vignette, Film Grain, Blur, Sharpen, Gamma, Hue Shift, Solarize, Color-Blindness Check, Image Viewer, Batch Rotate/Flip/Crop, Image Flipper, Add Border & Frame, Rounded Corners, Circle Crop, Stitch Screenshots (V), Stitch Images (H), Browser/macOS/Windows/Phone/Laptop Mockups, JPG↔PNG↔WebP↔AVIF↔BMP↔GIF converters (10), GIF Maker, Favicon Generator, Letter/Emoji Favicon, Image to ICO, App Icon Generator, Remove Solid/White Background, Signature Extractor, Green Screen Remover, Meme Generator, Add Caption, Add Text to Image, Image to ASCII Art, Sprite Sheet Generator, Placeholder Image Generator, Image to Base64, Batch Image Processor, Images to PDF, PDF to Images, Extract PDF Images, SVG to PNG, Color-Blindness Simulator, Background Generator, Mesh Gradient, Pattern Generator, Noise Texture, CSS Pattern Generator, GIF Frame Extractor, Webcam Photo.
- **PDF (61)**: PDF Editor, PDF Studio (organize/annotate/sign/watermark), PDF Viewer, Compress, Merge, Split, Extract/Delete/Reorder/Rotate/Duplicate/Reverse Pages, Page Organizer, PDF Annotator, Sign PDF, PDF to Images/Text/HTML/WebP/JPG/PNG, PDF Metadata, Remove PDF Metadata, PDF Size Analyzer, Add Watermark, Add Page Numbers, Extract PDF Images, PDF Screenshot, Remove Pages by Range, Compare PDFs, Redact PDF (secure), PDF Header & Footer, Add Date to PDF, Bates Numbering, Flatten PDF Form, PDF Structure/Page Count/Page Size/Version/Font/Attachment/Color-Space Inspectors, Text/Markdown/Word/PowerPoint/HTML to PDF, PDF Word Counter, PDF Presentation Mode, Extract Odd/Even Pages, Unlock, Protect (AES-256), Change Password, Restrict Permissions, N-up, Booklet Maker, Crop, Resize Pages, Add Margins, Merge Front & Back Scans, Images to PDF.
- **Data (38)**: CSV Studio, JSON Studio, CSV Analyzer/Cleaner/Charts, Duplicate Row Finder, Missing Value Analyzer, Column Splitter/Merger, Sort & Filter, CSV⇄JSON, CSV⇄TSV, Delimiter Converter, CSV Validator/Formatter, JSON Formatter/Validator/Viewer/Schema Generator/Diff, Statistics/StdDev/Percentile Calculators, YAML⇄JSON, JSON Minify/Sort Keys/Flatten/Unflatten/Escape/Unescape/JSONPath/to-TypeScript, CSV⇄JSON→SQL INSERT, Mock Data/CSV/JSON Generators.
- **Developer (134)**: Regex Tester/Patterns/Escape/Splitter/Match Extractor, Diff Checker, JWT Decoder + JWT Generator/Signer (HS/RS/PS/ES/EdDSA), Base64 Enc/Dec, URL Enc/Dec + Parser/Cleaner (UTM), HTML Enc/Dec, Hash Generator (SHA-1/256/384/512 + HMAC), UUID v4/v7, Nano ID, Timestamp Converter + Unix Timestamp, SQL Formatter/Minifier/INSERT Generator/IN Clause, YAML/XML Formatter+Validator, Cron Helper, HTTP Status Codes, MIME Lookup, User-Agent/Browser/Keyboard Inspectors, Hex/Binary/ASCII/Octal/Base32/ROT13/Morse/Unicode converters, JSON toolset, Query String Builder/Parser, UTM Builder/Cleaner, HTTP Client, cURL Converter/Generator, fetch()/Axios/HTTPie Code Generators, HTTP Headers + Git Command References, ASCII Table, Gitignore/Conventional Commit/Branch Name Generators, SemVer Calculator/Parser, GitHub URL Parser, Mock generators, HTML/CSS Formatter/Minifier, HTML+CSS+JS / CSS / JavaScript Playgrounds, Subnet/CIDR Calculator/Splitter, IP Range→CIDR, IPv6, IP Converter, chmod Calculator, Code to Image, Favicon/App Icon/Sprite Sheet/Placeholder/Base64, HTML to PDF, case converters (camel/Pascal/snake/kebab/CONSTANT/dot/path/lower/UPPER/Title/Sentence), Slug Generator, Whitespace Visualizer, Color Picker, Contrast Checker, CSS clamp(), Hex Viewer, px⇄rem/em, vw/vh Calculator, 8px Grid, Golden Ratio, Number Base Converter, Random String, Secret Key, File Hash/Checksum, 2FA TOTP, Key Pair/SSH/RSA Generators, Open Graph Image.
- **Text (68)**: Markdown Editor/Preview/to-HTML/HTML-to-MD/TOC/Link Extractor/Formatter/Diff, Text Cleaner/Analyzer/Diff, Word/Character/Sentence/Paragraph/Line Counters, Reading Time, Remove Duplicate/Empty Lines, Sort/Reverse/Shuffle Lines, Extract URLs/Emails/Hashtags/Mentions/Numbers/Phones, Case Converter suite, Slug Generator, Lorem Ipsum, Find & Replace (regex), Line Numbers, Whitespace Visualizer, Duplicate Word/Repeated Phrase Finders, Trim Whitespace, Remove Extra Spaces, Strip HTML, Smart Quotes→Straight, Fancy Text suite (30 styles: bold/italic/cursive/strikethrough/upsdown/small caps/bubble) + Fancy→Plain, Image to ASCII, PDF↔Text, Unicode Character Inspector, Text Redactor, Encrypt/Decrypt Text.
- **Design (45)**: Color Picker, Palette Generator, Gradient Generator, Shadow Generator, Border Radius, Contrast Checker, Type Scale, Font Pairing/Font Preview, SVG Viewer/Optimizer/to-PNG/Inspector, Spacing Calculator, Text Shadow, Glassmorphism, Neumorphism, Neo-Brutalism, CSS Button/Blob/Noise/Pattern/clamp()/Responsive Font Generators, Color-Blindness Simulator, Background/Mesh Gradient/Pattern/Noise Texture Generators, px⇄rem, Viewport Units, 8px Grid, Golden Ratio, Color Extractor, Palette from Image, Favicon/Letter Favicon, Sprite Sheet, Placeholder, CSS Formatter/Playground, Code to Image, Lorem Ipsum, Aspect Ratio, DPI & Print Size.
- **Files (17)**: File Inspector, ZIP Extractor/Creator, Batch Image Processor, File Type Detector, File Size Analyzer, Batch Rename, Duplicate File Finder, File Compare, Folder Overview, Archive Browser, Hex Viewer, Contact Sheet, MIME Lookup, File Hash/Checksum, Encrypt/Decrypt File.
- **Utilities (91)**: Scientific Calculator (+Pro), Unit Converter suite (Length/Weight/Temp/Speed/Area/Volume/Bytes), Percentage/Percentage Change/Ratio/Proportion, Compound Interest, CAGR, Loan/EMI/Mortgage, Simple Interest, SIP, Inflation, Savings Goal, Rule of 72, Discount/Tip/Split Bill, Unit Price, VAT/GST, Average/Weighted Average/Statistics, Prime Checker, GCD & LCM, Factorial, Exponent & Root, Logarithm, Modulo, Quadratic Solver, Fraction Calculator, Time Calculator, Date Difference/Working Days/Add-Subtract Days, Time Zone Converter, World Clock, DPI & Print, Resolution, Aspect Ratio, Week Number, ISO 8601, Relative Time, Countdown (+Timer), Duration, Random Number/Color/Name/Picker, Dice & Coin, Number Base, Roman Numerals, Number to Words, Amount in Words, Stopwatch, Pomodoro, BMI, Calorie/TDEE, Age, Fuel Cost, Electricity Cost, Running Pace, Timestamp Converter, px⇄rem, Viewport, 8px Grid, Golden Ratio, QR Code (+Wi-Fi/Contact vCard/Scanner), Barcode (Code 128/EAN-13/UPC-A/EAN-8/Code 39), Tone Generator, Noise Generator, Metronome, Hourly↔Annual Salary, ROI, Freelance Rate.
- **Business (32)**: Invoice/Receipt/Quote/Estimate/Simple Bill/Proforma Invoice Generators, Expense Report, Packing Slip, Purchase Order, Credit Note, Timesheet→Invoice, Profit Margin, Markup, Break-even, Revenue, Commission, ROI, ROAS, Conversion Rate, CTR, CPM, CPC, Hourly↔Salary, Freelance Rate, Simple Interest, VAT/GST, Mortgage, Signature Extractor, UTM Builder, QR/barcode, Amount in Words.
- **Social (33)**: Social Image Maker/Resizer, per-platform templates (IG Post/Story, X Post/Header, LinkedIn Post/Banner, YouTube Thumbnail/Banner, OG Image, Profile Picture), Social Character Counter, Caption/Line Break/Hashtag Formatters, Thread Splitter, Meme Generator, Add Caption, URL/UTM cleaners/builders, Code to Image, extractors, Fancy Text suite, QR Generator.
- **Security (36)**: Password/Passphrase/PIN/Random String/Random Hex/Random Base64/Secret Key Generators, EXIF Viewer/Remover, Image/Text Metadata tools, Text Redactor, Blur & Redact, Token Inspector, File Hash, Encrypt/Decrypt File & Text, 2FA TOTP, Key Pair/SSH/RSA Generators, PDF security suite (Redact/Remove Metadata/Unlock/Protect/Change Password/Restrict), JWT Decoder/Signer, Base64, Hash Generator, UUID, URL Cleaner, File Inspector.
- **Media (41)**: Audio Inspector/Waveform/Trimmer/Spectrogram/Volume/Fade/Speed/Tempo/Pitch/Reverse/Normalize/Silence-Removal/Stereo⇄Mono/to-WAV/Joiner, Video Metadata/Frame Extractor/Thumbnails/to-GIF/Trim/Crop/Compress/Resize/Rotate-Flip/Speed/Converter/Remove Audio/Extract Audio, GIF Frame Extractor/Maker, Images to GIF, Screen/Webcam Recorder, Voice Recorder, Webcam Photo, Tone/Noise/Frequency Sweep/Binaural/DTMF/Metronome.

### From HellyYeah (88 tools across 8 studios — 86 per studio counters plus Fill PDF Forms and Redact PDF from the homepage; take every capability)
- **PDF Studio (54)**: Scan Document (camera scanner), OCR PDF, Merge, Compress (-75%), Split, Alternate & Mix, Pages per Sheet, Booklet, Add/Remove Blank Pages, Split Pages in Half, Flip/Mirror, Organize Pages, Rotate, Crop & Resize, PDF to ZIP, Delete/Extract/Reverse Pages, Collate Two-Sided Scan, Combine into One Page, Fix Page Size, Rotate by Any Angle, Overlay PDFs, Posterize, Repair PDF, Edit PDF, Sign PDF, Fill PDF Forms, Add Watermark, Page Numbers, Header & Footer, Bates Numbering, Compare PDFs (word-level), Grayscale, Invert Colours, Flatten, Background Colour, Page Labels, Remove Annotations, Redact PDF, Text/Office/Images to PDF, Extract Embedded Images, PDF to Text/Word/Images, Protect, Edit Metadata, Unlock, GST Invoice, POS Billing, GST Filing Prep.
- **Image Studio (12)**: Compress, Convert, Resize, Crop, Remove Image Metadata, Image Editor (layers), Remove Background (on-device AI), Upscale Image (AI 2×/4×), Remove Objects (AI inpaint), Passport Photo (official sizes + print sheet), Collage Maker (2–9 photos), Image to SVG (vectorize).
- **Video Studio (11)**: Compress, Convert, Video to GIF, Extract Audio, Extract Frames, Trim & Crop, Merge Videos, Change Speed, Social Formats (Reels/Stories/YouTube/X), Automatic Subtitles (SRT/VTT/burn-in), Video Editor (multitrack timeline).
- **Audio Studio (6)**: Compress & Convert, Trim & Merge, Remove Silence, Speech to Text, Noise Reduction, Podcast Editor.
- **Product Studio (2)**: Screen Recorder (screen+cam+voice, polish, MP4/GIF), Device Mockups.
- **Design Studio (1)**: Design Editor + 12 templates.
- **File Utilities (1)**: P2P File Share (encrypted WebRTC, no upload).
- **Workflow Studio (1)**: Workflow Builder + 6 templates.
- Roadmap to include: Business Contracts (e-signature ready), Collab Whiteboard (P2P), Share for Review.

---

## APPENDIX B — WHAT NEITHER PRODUCT HAS (ship these as OUR moat)

1. Full PWA + offline for every tool (Jellykit has app-level offline, HellyYeah effectively none — we go further: offline AI models + offline workflow templates).
2. Workflow engine spanning ALL media (both are narrower: HellyYeah = PDF/image only; Jellykit has none).
3. AI copilot for tool-chain discovery from natural language.
4. Output handoff / pipeline trail between tools without re-uploading.
5. SEO/AEO/GEO engine: FAQPage+HowTo+SoftwareApplication JSON-LD per tool (Jellykit has FAQs but no schema; HellyYeah has no FAQ content or schema), llms.txt, comparison hub content, multi-language hreflang.
6. Multi-language UI; high-contrast theme; density modes; WCAG 2.2 AA.
7. Optional E2E-encrypted cloud sync + team spaces (later) — both are strictly local-only; we are "local-first, cloud-optional".
8. Plugin architecture + public API/CLI for automation.
9. Shareable workflow recipes via URL.
10. A "mega search" that searches tools, docs, and your recent files at once.

END OF PROMPT.
