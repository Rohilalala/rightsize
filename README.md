# LLM Cost Optimizer

A free tool that grades an LLM workload's spend and shows, with sources, how much each change would save. Work in progress: see `docs/` for the design and build plan, and `BUILD_LOG.md` for daily progress.

## Quick start

```bash
npm install
cp .env.example .env.local   # optional; the app builds and tests run without it
npm run dev                  # http://localhost:3000
npm run lint && npm run typecheck && npm test
```
