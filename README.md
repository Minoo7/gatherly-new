# Gatherly

An intelligent content management system that helps you save, rank, and discover your most valuable digital content using AI-powered analysis and Swiss tournament ranking.

## What is Gatherly?

Save links, videos, articles, and ideas from anywhere on the web. Use head-to-head comparisons to rank content by what matters most to you. AI handles the rest—semantic search, auto-summarization, and smart categorization.

## Features

- **Multi-source imports** - YouTube playlists, Reddit saves, Readwise highlights, or manual entry
- **Swiss tournament ranking** - Pairwise comparisons with ELO ratings to surface top content
- **AI-powered search** - Semantic search using vector embeddings (OpenAI or Gemini)
- **Smart organization** - Auto-categorization, keyword extraction, and entity recognition
- **Consumption tracking** - Mark items as consumed and track your reading/watching history

## Tech Stack

- Next.js 16 + React 19 + TypeScript
- PostgreSQL with pgvector for semantic search
- Drizzle ORM for type-safe queries
- OpenAI or Google Gemini for embeddings
- Tailwind CSS + Radix UI

## Quick Start

**Prerequisites:** Node.js 18+, PostgreSQL 16+ with pgvector

```bash
# Clone and install
git clone https://github.com/Minoo7/gatherly-new.git
cd gatherly-new
npm install

# Set up database (Docker)
docker-compose up -d

# Configure environment
cp .env.example .env  # Edit with your API keys

# Required in .env:
# DATABASE_URL=postgresql://postgres:password@localhost:5432/gatherly
# OPENAI_API_KEY=sk-proj-...  (or GEMINI_API_KEY)

# Initialize database
npm run db:push

# Start dev server
npm run dev
```

Visit [http://localhost:3001](http://localhost:3001)

## Project Structure

```
src/
├── app/              # Next.js pages and API routes
│   ├── (dashboard)/  # Main UI (ranking, search, top-20)
│   └── api/          # Backend endpoints
├── components/       # React components
└── lib/              # Core logic (db, ai, ranking, search)

import-tools/         # Python CLIs for batch imports
docs/                 # Additional documentation
```

## Documentation

- [Import Tools](./import-tools/README.md) - Batch import from YouTube, Reddit, Readwise
- [Siri Shortcuts API](./docs/siri-shortcut-api.md) - iOS integration
- [Implementation Gaps](./docs/implementation-gaps.md) - Known limitations and roadmap
- [Ranking System](./docs/ranking-confidence.md) - How the algorithm works

## Development

```bash
npm run dev          # Start dev server
npm run build        # Production build
npm run lint         # ESLint
npm run db:studio    # Browse database with Drizzle Studio
```

## Contributing

See [docs/implementation-gaps.md](./docs/implementation-gaps.md) for planned features. Auth is currently mocked—real NextAuth.js implementation needed for production.

## License

Private project, not licensed for public use.
