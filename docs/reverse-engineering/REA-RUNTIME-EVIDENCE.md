# REA Runtime Evidence — freeCodeCamp vs EduNexus Pro

> **Generated:** 2026-12-21 · **Tooling:** `reverse-engineer-anything` skill + REA MCP (`capture_browser_scenario`) · **Scope:** public, read-only, unauthenticated browser replay in an owned temporary Chromium profile. No login, no mutations, no production data access, no secrets.

## Purpose
The skill documentation recommends source tools for ordinary source-repository analysis, but live browser replay adds runtime evidence for **observable public UX/accessibility** that source alone cannot establish. Two controlled replays were captured to compare the live public entry points.

## Evidence Captures

### E-1 — freeCodeCamp live homepage
- **Operation:** `mcp__rea__capture_browser_scenario` (launch mode, `/usr/bin/google-chrome`, Chromium 151.0.7922.137)
- **Start URL:** `https://www.freecodecamp.org/`
- **Actions:** `goto_start`, `wait_for_timeout` 1500 ms
- **Captured sections:** DOM + accessibility after start and after settle; final URL
- **Evidence IDs:** parent `ev_577bea74ea5931d670567ad4f67b5b6acbe972d5098951c48c2d9aad0b5750ff` · summary view `ev_02f774d7532110188482ea84bc8de0b3d801ea931e3e319f6abc69741ef09769`
- **Observed (from returned accessibility tree, 16,842 bytes, sha256 `0bad4866…`):**
  - Skip link "Skip to content" + primary nav ("freeCodeCamp Curriculum", Change Language, Menu, Sign in → `https://api.freecodecamp.org/signin`)
  - H1 "Build Your Skills for Free."; CTAs "Get started (it's free)"; benefits; alumni testimonials; recommended curriculum links (`/learn/responsive-web-design-v9/`, `/learn/javascript-v9/`, `/learn/front-end-development-libraries-v9/`, `/learn/python-v9/`, `/learn/relational-databases-v9/`, `/learn/back-end-development-and-apis-v9/`, `/learn/full-stack-developer-v9/`)
  - Daily coding challenge link (`/learn/daily-coding-challenge/12-18`); language tracks (English/Spanish/Chinese); extra paths (Odin, Coding Interview Prep, Project Euler, Rosetta Code); C# Microsoft cert
  - Course catalog preview cards (Python, Computer Fundamentals, HTML) + "See All Courses" → `/catalog`; FAQ; footer with legal/community/mobile links
- **Limitations (returned by REA):** controlled replay not current application state; no network bodies captured; event order not causality; browser host platform unobserved.

### E-2 — EduNexus Pro live homepage
- **Operation:** `mcp__rea__capture_browser_scenario` (launch mode, `/usr/bin/google-chrome`, Chromium 151.0.7922.137)
- **Start URL:** `https://edunexus.kibm.in/`
- **Actions:** `goto_start`, `wait_for_timeout` 2000 ms
- **Captured sections:** DOM + accessibility after start and after settle; final URL
- **Evidence IDs:** parent `ev_93d7e2444e94041eb898cdbc37ec8b851dbfb405032aadfb0e8e92d867f448e2` · summary view `ev_eae6a6d63b11a45270e051eb95c788aa2c0a0936eaa4ffaa5cc7429e5dd883fd`
- **Observed (returned accessibility tree, 8,862 bytes, sha256 `e37b7aac…`):**
  - Nav: logo, Home, Courses/Programs buttons, Internship, Certificates/Practice dropdown, About, Contact, Toggle theme, Sign In/Get Started
  - Banner "💻 Desktop Recommended" (aligns with responsive gap)
  - Hero "Nexus Academic & Embedded Innovation"; Telegram CTA; Start Learning Now/Browse Curriculum
  - Live stats: 67+ students, 9 tracks, 180+ modules, 4,258+ practice quizzes
  - Categories: Programming 4, IoT 1, Embedded Systems 1, Web Development 1, CAD & Design 2
  - Curated paths (Office Professional, Web Developer, Embedded Engineer, CAD Designer) — currently hardcoded on Home rather than a path entity
  - "How It Works" step 2 still says "Enrol and learn" — aligns with owner change to free learning
  - Hall of Fame leaderboard; Verification & Trust; embedded Student Login form (duplicate of `/login`); Diwali offer popup (`dialog` role with heading/link/image/close button) — course-payment messaging ("Course access is granted only after the existing admin payment verification") conflicts with new owner model (free learning; certificate-only payment)
  - Footer: © 2026 Edunexus Automation Labs; links Courses, Internship, Verify, About, Contact, Terms, Privacy, Refund; Notifications region
- **Limitations:** same REA caveats; unauthenticated view only; no authenticated dashboard/admin/certificate replay; production DB state not observed.

## Reconciliation Notes
- Runtime evidence confirms source findings: EduNexus has no skip link in observed nav (fCC has one); EduNexus landing embeds a login form and course-payment offer copy; curated paths are Home-only; desktop recommendation banner reflects mobile gaps.
- These are **observations/inferences within a controlled replay**, not claims about current backend state or authenticated behavior. Authenticated flows remain source-verified only in Phase 0.

## Safety
- Only public GET-style navigation was performed in an isolated provider-owned Chromium profile; process terminated after capture.
- No credentials supplied, no form submission, no storage mutations, no `.env`/secret access.
