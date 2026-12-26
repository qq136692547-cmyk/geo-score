# GeoScore 🌐 — GEO Audit Tool for AI Search Visibility

**Check your website's visibility to ChatGPT, Perplexity, Claude, Gemini, and Google AI Overviews.**  
*Audit locally via Chrome Extension or Terminal CLI; order a 48h Done-For-You Fix Pack or weekly Pro monitoring on [geoscore.help](https://geoscore.help/).*

[![GeoScore AI Readiness](https://geoscore.help/badge/geoscore.help.svg)](https://geoscore.help/?audit=https%3A%2F%2Fgeoscore.help%2F)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Chrome Web Store](https://img.shields.io/badge/Chrome_Web_Store-v1.9.0-blue?logo=google-chrome)](https://chromewebstore.google.com/detail/geoscore-free-geo-aeo-llm/cboppgehhkhaamcgfcikhekkdaelichn)
[![Built with Astro](https://img.shields.io/badge/Built%20with-Astro-ff5a03?logo=astro)](https://astro.build)
[![Cloudflare Pages](https://img.shields.io/badge/Hosted%20on-Cloudflare%20Pages-F38020?logo=cloudflarepages&logoColor=white)](https://geoscore.help/)
[![Glama MCP Server](https://glama.ai/mcp/servers/qq136692547-cmyk/geo-score/badges/score.svg)](https://glama.ai/mcp/servers/qq136692547-cmyk/geo-score)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

<p align="center">
  <a href="https://chromewebstore.google.com/detail/geoscore-free-geo-aeo-llm/cboppgehhkhaamcgfcikhekkdaelichn">
    <img src="extension/store-assets/screenshot-1-hero-85-checks.png" alt="GeoScore - 11 Dimensions 85 Strict Checks" width="880">
  </a>
</p>

---

## 🚀 Try It & Ecosystem Quickstart

- **Web Audit & Remediation Hub**: [geoscore.help](https://geoscore.help) — Full instant audit, radar charts, a **$49 Done-For-You AI Visibility Fix Pack** (48h manual delivery), and optional weekly monitoring.
- **Official Chrome Extension**: [Chrome Web Store](https://chromewebstore.google.com/detail/geoscore-free-geo-aeo-llm/cboppgehhkhaamcgfcikhekkdaelichn) — Audit open tabs, debug localhost, and inspect live DOM differences.
- **Terminal CLI (Zero Install)**: `npx geoscore https://example.com` — Fast 11-dimension scan with JSON/CI gate support.
- **MCP Server for AI Agents**: `npx -y -p geoscore geoscore-mcp` — Real-time GEO context and fix-file generation for Claude Desktop & Cursor (standalone `geoscore-mcp` npm package is queued for publication; this command runs directly from `geoscore`).

> 💡 **Open-Core Model**:
> - **Free & Open-Source (MIT)**: Core 11-dimension 85-signal audit engine, CLI scanner (`npx geoscore`), Chrome Side Panel extension, and MCP Server.
> - **Commercial Services on [geoscore.help](https://geoscore.help/)**: **Pro ($9/mo or $79/yr, 5 domains)**, **Studio ($29/mo, 15 domains)**, and **Agency ($59/mo, 50 domains)** (weekly technical regression monitoring, 30-day cloud audit history, regression alerts, PDF export, and AI Citation Simulator), plus the one-time **$49 Done-For-You AI Visibility Fix Pack** (48h manual delivery; $129 for up to 10 products).

### Glama MCP Directory & Online Inspector

Browse GeoScore MCP's tools (`audit_url`, `generate_fixes`), check its quality score, or test it directly online with [MCP Inspector](https://glama.ai/mcp/inspector) on the [Glama MCP Server listing](https://glama.ai/mcp/servers/qq136692547-cmyk/geo-score):

<a href="https://glama.ai/mcp/servers/qq136692547-cmyk/geo-score">
  <img width="380" height="200" src="https://glama.ai/mcp/servers/qq136692547-cmyk/geo-score/badge" alt="GeoScore MCP server" />
</a>

## 🏷️ Live GEO Score Badge for Your README

Embed a live 0–100 AI-readiness SVG badge for any public domain in your GitHub README or site footer (edge-cached for 6 hours with SSRF protection — see [v1.9 Live Badges guide](https://geoscore.help/blog/geoscore-v1-9-live-badges-stack-detection/)):

```markdown
[![GeoScore AI Readiness](https://geoscore.help/badge/yourdomain.com.svg)](https://geoscore.help/?audit=https%3A%2F%2Fyourdomain.com%2F)
```

```html
<a href="https://geoscore.help/?audit=https%3A%2F%2Fyourdomain.com%2F" target="_blank" rel="noopener"><img src="https://geoscore.help/badge/yourdomain.com.svg" alt="GeoScore AI Readiness" height="20" /></a>
```

## 📖 What is GeoScore?

GeoScore is a **free, open-source, web-based GEO (Generative Engine Optimization) audit tool** that:

1. **Scans** your website for AI-search signals (robots.txt, llms.txt, JSON-LD, meta tags, content quality, E-E-A-T, and more)
2. **Scores** 0–100 across 11 weighted dimensions + negative signals deduction + prompt injection detection
3. **Recommends** prioritized fixes with ready-to-paste code snippets
4. **Exports** reports as Markdown, JSON, or CSV
5. **Monitors** your AI visibility over time with scheduled re-audits (Pro)

No installation required. Just enter a URL. Available in [English](https://geoscore.help) and [Chinese](https://geoscore.help/zh/).

## 🧠 Scoring System

GeoScore synthesizes frameworks from the leading GEO/AEO open-source projects:

| Dimension | Weight | Source |
|-----------|--------|--------|
| AI Crawlability (Robots.txt) | 12% | geo-optimization-handbook, Auriti-Labs |
| AI Guidance (llms.txt) | 12% | geo-optimization-handbook, best-aeo-skill |
| Structured Data (Schema) | 14% | handbook, evolv3ai, Auriti-Labs |
| Meta & Social Tags | 10% | geo-optimization-handbook, piiiico |
| Content Quality | 12% | handbook, Auriti-Labs, geo-optimizer (Go) |
| E-E-A-T Signals | 8% | evolv3ai, best-aeo-skill |
| Brand & Entity | 8% | geo-optimization-handbook, best-aeo-skill |
| Citation Readiness | 8% | best-aeo-skill, geo-seo-claude |
| Discovery Endpoints | 6% | geo-optimization-handbook |
| Agent-Friendliness | 4% | ax-score, agentscore |
| Freshness & Maintenance | 4% | evolv3ai |
| Negative Signals | Deduction | handbook + UC Berkeley EMNLP 2024 |
| Prompt Injection Detection | Deduction | Handbook + OWASP LLM Top 10 |

**Score Levels:**
- **86–100** ⭐ Excellent — Fully GEO-optimized
- **68–85** ✅ Good — Minor gaps remain
- **36–67** ⚠️ Basic — Significant work needed
- **0–35** 🔴 Critical — Major overhaul required

## 🏗 Architecture & Ecosystem

<p align="center">
  <img src="extension/store-assets/screenshot-5-ecosystem-bilingual.png" alt="Unified GEO Engine Across All Your Tools - Web, Extension, CLI, MCP" width="880">
</p>

GeoScore delivers a comprehensive 4-in-1 toolchain covering the full GEO optimization lifecycle:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                            GeoScore Core Engine                             │
│                  11 Dimensions · 20 AI Crawlers · 85 Checks                 │
└───────┬──────────────────────┬──────────────────────┬────────────────┬──────┘
        │                      │                      │                │
        ▼                      ▼                      ▼                ▼
┌────────────────┐    ┌─────────────────┐    ┌──────────────────┐   ┌─────────────────┐
│    Web App     │    │ Chrome Extension│    │     CLI Tool     │   │   MCP Server    │
│(geoscore.help) │    │  (Manifest V3)  │    │  (npx geoscore)  │   │ (geoscore-mcp)  │
├────────────────┤    ├─────────────────┤    ├──────────────────┤   ├─────────────────┤
│• Free browser  │    │• In-tab audit   │    │• Terminal audits │   │• Claude Desktop │
│  instant audit │    │  (Side Panel)   │    │• CI/CD pipeline  │   │  & Cursor agent │
│• Radar charts  │    │• Localhost/dev  │    │• JSON, HTML &    │   │• Zero-config    │
│• Sitemap batch │    │• Bypass WAF/CORS│    │  quiet modes     │   │  agent tools    │
│• Pro monitor   │    │• SSR vs CSR DOM │    │• Auto-fix export │   │• Real-time GEO  │
│  & cloud sync  │    │  diff analysis  │    │  to ./geo-fixes/ │   │  context        │
└────────────────┘    └─────────────────┘    └──────────────────┘   └─────────────────┘
```

### Ecosystem Capability Matrix

| Capability / Feature | Web App (`geoscore.help`) | Chrome Extension (MV3) | CLI (`npx geoscore`) | MCP Server (`geoscore-mcp`) |
| :--- | :---: | :---: | :---: | :---: |
| **Public Website Audit** | ✅ | ✅ | ✅ | ✅ |
| **Localhost / Dev Server** | ❌ (Proxy blocked) | ✅ (Direct tab access) | ✅ (`http://localhost`) | ✅ |
| **Bypass WAF / Cloudflare** | ❌ (Edge rate limited) | ✅ (Browser execution) | ⚠️ (Depends on IP/WAF) | ⚠️ |
| **SSR vs CSR DOM Diff** | ❌ (Raw HTML only) | ✅ (Live DOM vs SSR) | ❌ (Node fetch) | ❌ |
| **On-Page Visual Highlight** | ❌ | ✅ (Direct DOM inspect) | ❌ | ❌ |
| **Sitemap Batch Scan** | ✅ | ↗️ (Redirects to Web) | ❌ | ❌ |
| **Pro Weekly Monitoring** | ✅ | ↗️ (Links to Cloud) | ❌ | ❌ |
| **CI / CD Pipeline Gate** | ❌ | ❌ | ✅ (`--quiet`, `--json`) | ❌ |
| **AI Agent Integration** | ❌ | ❌ | ⚠️ (Subprocess) | ✅ (Native MCP) |
| **Fix Files Generation** | ✅ (Download) | ✅ (Download/Copy) | ✅ (`--fix`) | ✅ (`generate_fixes`) |

### 💎 Open-Core Architecture & Commercial Division

GeoScore operates under an **Open-Core** philosophy: standard audit algorithms and developer tools are 100% free and open-source, while high-value automation and cloud intelligence are provided commercially on [geoscore.help](https://geoscore.help/).

| Tier | Capability | Deliverables | Pricing & Access |
| :--- | :--- | :--- | :--- |
| **Core Open-Source**<br/>*(MIT License)* | • 11-Dimension / 85-Check Engine<br/>• Terminal CLI Scanner<br/>• Chrome Extension MV3<br/>• MCP Server for AI Agents | Full diagnostic breakdown, 0–100 score, negative signal analysis, and prompt injection detection | **100% Free**<br/>(`npx geoscore` / GitHub) |
| **Pro / Studio / Agency**<br/>*(Commercial SaaS)* | • Weekly technical regression monitoring<br/>• 30-day cloud audit history & alerts<br/>• PDF exports & AI Citation Simulator | Scheduled 11-dimension checks across domains, regression alerts, client-ready PDF exports, and 30 monthly simulator runs | **$9/mo** (5 domains) · **$29/mo** (15 domains) · **$59/mo** (50 domains)<br/>7-day free trial ([Pricing](https://geoscore.help/pricing/)) |
| **AI Visibility Fix Pack**<br/>*(Done-For-You Service)* | • Custom `llms.txt` from your real catalog<br/>• Explicit AI-crawler `robots.txt` diagnosis<br/>• Product JSON-LD schema & re-audit | Hand-crafted catalog-specific files, 1-page audit summary, and post-deploy before/after re-audit delivered within 48h | **$49 one-time** (`$129` for up to 10 products)<br/>([Fix Pack](https://geoscore.help/fixpack/)) |

### 🔬 Visual Diagnostics: In-Page X-Ray & SSR vs CSR Reality Check

| SSR Raw HTML vs CSR Live DOM Analysis | In-Page Visual DOM X-Ray |
| :---: | :---: |
| <img src="extension/store-assets/screenshot-2-ssr-vs-csr-diff.png" alt="SSR vs CSR Diff" width="440"> | <img src="extension/store-assets/screenshot-3-inpage-xray.png" alt="In-Page X-Ray" width="440"> |

<p align="center">
  <img src="extension/store-assets/screenshot-4-cursor-prompt-localhost.png" alt="Instant AI Prompts for Cursor Composer & Claude Code" width="880">
</p>

## 🛠 Tech Stack

| Component | Technology |
|-----------|-----------|
| Framework | [Astro](https://astro.build) |
| Styling | [Tailwind CSS v4](https://tailwindcss.com) |
| Charts | [Chart.js](https://www.chartjs.org) |
| CORS Proxy | [Cloudflare Workers](https://workers.cloudflare.com) |
| Storage | Browser localStorage |
| Deployment | Cloudflare Pages + Cloudflare Workers |
| Tests | [Vitest](https://vitest.dev) |

## 📦 Project Structure

```
geo-score/
├── src/
│   ├── pages/           # Astro pages (index, audit/[url], about)
│   ├── components/      # UI components (radar chart, export, history)
│   ├── lib/             # Core library
│   │   ├── analyzers/   # 11 dimension analyzers + 2 deduction checks
│   │   ├── scanner.js   # Main orchestrator
│   │   ├── fetcher.js   # Resource fetching
│   │   ├── scoring.js   # Score computation
│   │   ├── recommendations.js
│   │   ├── history.js   # localStorage management
│   │   └── export.js    # Report export
│   ├── layouts/         # Page layouts
│   └── styles/          # Global CSS
├── worker/              # Cloudflare Worker
├── tests/               # Vitest test suite
└── public/              # Static assets
```

## Included Handbook

This repository includes the complete **[GEO Optimization Handbook](docs/handbook/)** — a comprehensive guide to Generative Engine Optimization:

- **7 methodology chapters** — core concepts, AI search platforms, citation strategies, structured data, trust stack, negative signals, academic research
- **4 practical guides** — static-site GEO, FAQ/HowTo schema, blogger GEO, small-business GEO
- **2 checklists** — pre-publish and audit scoring
- Templates and promotion materials

Previously a standalone repository, now consolidated under `docs/handbook/`.


## 🚦 Getting Started

### Prerequisites

- Node.js 18+
- npm

### Development

```bash
# Clone
git clone https://github.com/qq136692547-cmyk/geo-score.git
cd geo-score

# Install
npm install

# Dev server
npm run dev

# Build for production
npm run build

# Preview build
npm run preview
```

### Running Tests

```bash
npm test
```


### CLI Audit (No Installation)

Run a GEO audit directly from your terminal with zero global installation:

```bash
# Standard terminal report
npx geoscore https://example.com

# Machine-readable JSON output
npx geoscore https://example.com --json

# Generate fix files (llms.txt, robots.txt, JSON-LD) into ./geo-fixes/
npx geoscore https://example.com --fix

# Quiet mode (prints only numeric score 0-100 for CI/CD gates)
npx geoscore https://example.com --quiet
```

### 🧩 Chrome Extension (Manifest V3)

Audit any open browser tab, inspect rendered DOM, and debug localhost applications:
- **Chrome Web Store**: [GeoScore: Free GEO, AEO & llms.txt Audit](https://chromewebstore.google.com/detail/geoscore-free-geo-aeo-llm/cboppgehhkhaamcgfcikhekkdaelichn)
- **Source Code & Manual Install**: See [`extension/README.md`](extension/README.md).

### 🤖 MCP Server (Model Context Protocol)

Integrate GeoScore directly into Claude Desktop, Cursor, or any MCP-compatible agent:

```json
{
  "mcpServers": {
    "geoscore": {
      "command": "npx",
      "args": ["-y", "-p", "geoscore", "geoscore-mcp"]
    }
  }
}
```
See [`MCP.md`](MCP.md) for full protocol specs and available tools (`audit_url`, `generate_fixes`).

### Deploying the Worker

```bash
cd worker
npm install
npx wrangler deploy
```

## 🙏 Credits & Acknowledgments

GeoScore couldn'\''t exist without the incredible open-source GEO/AEO community:

### Scoring Frameworks
- **[GEO Optimization Handbook](docs/handbook/)** — Core 8-dimension scoring system and comprehensive GEO reference
- **[Auriti-Labs/geo-optimizer-skill](https://github.com/Auriti-Labs/geo-optimizer-skill)** — 8-dimension scoring, 47 strategies, 16 CLI commands (⭐594)
- **[zubair-trabzada/geo-seo-claude](https://github.com/zubair-trabzada/geo-seo-claude)** — GEO-first SEO skill with pdf reporting (⭐9011)
- **[metawhisp/best-aeo-skill](https://github.com/metawhisp/best-aeo-skill)** — 4-vector composite GEO score with 33 evidence collectors
- **[evolv3ai/aeo-audit](https://github.com/evolv3ai/aeo-audit)** — 14 ranking factor AEO scoring with weighted dimensions
- **[antlio/agentimization](https://github.com/antlio/agentimization)** — CLI GEO audit with radar visualization
- **[agentgram/ax-score](https://github.com/agentgram/ax-score)** — Lighthouse for AI Agents, 6-dimension agent-friendliness scoring
- **[carter-wzq/geo-audit-mcp](https://github.com/carter-wzq/geo-audit-mcp)** — 31-signal MCP GEO audit server

### Implementation References
- **[geo-team-red/geo-optimizer](https://github.com/geo-team-red/geo-optimizer)** — Pluggable GEO framework in Go (⭐202)
- **[cxcscmu/AutoGEO](https://github.com/cxcscmu/AutoGEO)** — ICLR 2026 automated GEO framework (⭐182)
- **[ai-search-guru/getcito](https://github.com/ai-search-guru/getcito-worlds-first-open-source-aio-aeo-or-geo-tool)** — AI search optimization SaaS (⭐141)
- **[isreadyai/isreadyai](https://github.com/isreadyai/isreadyai)** — AI visibility scoring CLI + web
- **[madeburo/GEO-AI-Woo](https://github.com/madeburo/GEO-AI-Woo)** — WordPress GEO plugin (⭐29)
- **[piiiico/aeo-audit](https://github.com/piiiico/aeo-audit)** — Schema.org and meta tag deep analysis
- **[josedasilva11/aeo-audit](https://github.com/josedasilva11/aeo-audit)** — Python CLI with readability scoring
- **[SeyitKaanGunes/ai-agent-search-optimization](https://github.com/SeyitKaanGunes/ai-agent-search-optimization)** — MCP server integration
- **[mykpono/ultimate-seo-geo](https://github.com/mykpono/ultimate-seo-geo)** — Audit→Plan→Execute workflow (⭐58)
- **[waqasbangash121/seo-geo-analyzer](https://github.com/waqasbangash121/seo-geo-analyzer)** — 24-factor SEO/GEO dashboard

### Research Foundation
- **Princeton KDD 2024** — [GEO: Generative Engine Optimization](https://arxiv.org/abs/2311.09735) (original paper)
- **CMU ICLR 2026** — [AutoGEO](https://arxiv.org/abs/2510.11438) (automated GEO framework)
- **UC Berkeley EMNLP 2024** — Negative signals in AI citation

## 📄 License

MIT

## 🤝 Contributing

PRs welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.


## Credits & Thanks

GeoScore synthesizes methodologies from these **30+ open-source GEO/AEO projects**. We extend our gratitude to the entire community.

| Project | Stars | What we learned |
|---------|-------|-----------------|
| [GEO Optimization Handbook](docs/handbook/) | — | Core GEO handbook, 8-dimension 100-point scoring |
| [Auriti-Labs/geo-optimizer-skill](https://github.com/Auriti-Labs/geo-optimizer-skill) | ⭐594 | 8-dimension scoring, 47 strategies, multi-format output |
| [zubair-trabzada/geo-seo-claude](https://github.com/zubair-trabzada/geo-seo-claude) | ⭐9011 | GEO-first SEO skill, parallel sub-agent auditing |
| [metawhisp/best-aeo-skill](https://github.com/metawhisp/best-aeo-skill) | ⭐1 | 4-vector composite score, 33 evidence collectors, confidence labels |
| [evolv3ai/aeo-audit](https://github.com/evolv3ai/aeo-audit) | — | 14 ranking factor AEO scoring with weighted dimensions |
| [agentgram/ax-score](https://github.com/agentgram/ax-score) | ⭐3 | "Lighthouse for AI Agents", 6-dimension agent-friendliness |
| [antlio/agentimization](https://github.com/antlio/agentimization) | ⭐4 | CLI GEO audit with radar visualization |
| [carter-wzq/geo-audit-mcp](https://github.com/carter-wzq/geo-audit-mcp) | — | 31-signal MCP GEO audit server |
| [geo-team-red/geo-optimizer](https://github.com/geo-team-red/geo-optimizer) | ⭐202 | Pluggable GEO framework in Go, 5 built-in strategies |
| [cxcscmu/AutoGEO](https://github.com/cxcscmu/AutoGEO) | ⭐182 | ICLR 2026 automated GEO framework |
| [ai-search-guru/getcito](https://github.com/ai-search-guru/getcito-worlds-first-open-source-aio-aeo-or-geo-tool) | ⭐141 | AI search optimization SaaS |
| [madeburo/GEO-AI-Woo](https://github.com/madeburo/GEO-AI-Woo) | ⭐29 | WordPress GEO integration, llms.txt generation |
| [waqasbangash121/seo-geo-analyzer](https://github.com/waqasbangash121/seo-geo-analyzer) | — | 24-factor SEO/GEO interactive dashboard |
| [isreadyai/isreadyai](https://github.com/isreadyai/isreadyai) | ⭐2 | Web UI + CLI + GitHub Action AI visibility scoring |
| [mykpono/ultimate-seo-geo](https://github.com/mykpono/ultimate-seo-geo) | ⭐58 | Audit->Plan->Execute three-phase workflow |
| [piiiico/aeo-audit](https://github.com/piiiico/aeo-audit) | — | Schema.org and meta tag deep analysis |
| [josedasilva11/aeo-audit](https://github.com/josedasilva11/aeo-audit) | — | Python CLI with readability scoring |
| [onvoyage-ai/gtm-engineer-skills](https://github.com/onvoyage-ai/gtm-engineer-skills) | ⭐1250 | Enterprise-level AEO/GEO skill |

### Research Foundation

- **Princeton KDD 2024** — [GEO: Generative Engine Optimization](https://arxiv.org/abs/2311.09735) (original paper)
- **CMU ICLR 2026** — [AutoGEO](https://arxiv.org/abs/2510.11438) (automated GEO framework)
- **UC Berkeley EMNLP 2024** — Negative signals in AI citation

---

## 🔮 Roadmap

- [x] Batch audit via sitemap.xml
- [x] Multi-site comparison
- [x] Trend tracking (scheduled audits)
- [ ] AI-powered fix suggestions
- [ ] Deep SEO supplement (Core Web Vitals)
- [ ] WordPress plugin version
- [x] MCP server for AI agent integration
