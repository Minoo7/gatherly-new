# Gatherly 🎯

**Gatherly** is an intelligent content management and ranking system that helps you organize, prioritize, and discover your most valuable digital content. Save links, videos, articles, and ideas from across the web, then use AI-powered ranking to surface what matters most.

## ✨ Key Features

### 📥 **Multi-Source Content Import**
- **Manual Entry**: Quick-add links, notes, ideas, and tasks
- **Import Tools**: Batch import from YouTube, Reddit, and Readwise
- **Siri Shortcuts**: Capture content directly from iOS with a custom API
- **Smart Detection**: Automatically identifies content type (video, article, image, etc.)

### 🧠 **AI-Powered Intelligence**
- **Semantic Search**: Vector embeddings (OpenAI/Gemini) for context-aware search
- **Auto-Summarization**: AI-generated summaries for quick scanning
- **Keyword Extraction**: Automatic tagging and categorization
- **Entity Recognition**: Identifies people, places, and concepts

### 🏆 **Swiss Tournament Ranking**
- **Head-to-Head Comparisons**: Compare items pairwise to reveal true preferences
- **ELO Rating System**: Mathematical ranking that adapts with every comparison
- **Top-20 View**: Always know your highest-priority content
- **Consumption Tracking**: Mark items as consumed and archive them

### 🔍 **Advanced Search & Organization**
- **Full-Text Search**: Find content by title, summary, or keywords
- **Semantic Similarity**: Discover related items using AI embeddings
- **Filter by Type**: Videos, links, articles, tasks, ideas, recipes, and more
- **Recently Deleted**: Soft-delete with 30-day recovery period

### 🎨 **Modern UI/UX**
- **Dark/Light Mode**: Automatic theme switching
- **Responsive Design**: Works seamlessly on desktop and mobile
- **Real-Time Updates**: React Query for optimistic updates
- **Smooth Animations**: Framer Motion for delightful interactions

## 🛠️ Technology Stack

### Frontend
- **[Next.js 16](https://nextjs.org/)** - React framework with App Router
- **[React 19](https://react.dev/)** - Latest React with Server Components
- **[TypeScript](https://www.typescriptlang.org/)** - Type safety throughout
- **[Tailwind CSS v4](https://tailwindcss.com/)** - Modern styling
- **[Radix UI](https://www.radix-ui.com/)** - Accessible component primitives
- **[Framer Motion](https://www.framer.com/motion/)** - Animation library
- **[TanStack Query](https://tanstack.com/query)** - Data fetching and caching

### Backend
- **[PostgreSQL](https://www.postgresql.org/)** - Primary database
- **[pgvector](https://github.com/pgvector/pgvector)** - Vector similarity search
- **[Drizzle ORM](https://orm.drizzle.team/)** - Type-safe database queries
- **[Vercel Blob](https://vercel.com/docs/storage/vercel-blob)** - File storage for images/audio

### AI/ML
- **[OpenAI API](https://platform.openai.com/)** - GPT-4 and text-embedding-3-small
- **[Google Gemini](https://ai.google.dev/)** - Alternative AI provider
- **[elo-rank](https://www.npmjs.com/package/elo-rank)** - ELO rating calculations

### Import Tools
- **Python 3.8+** - CLI scripts for external platform exports
- **YouTube Data API** - Playlist and Watch Later imports
- **Reddit API (PRAW)** - Saved posts and comments
- **Readwise API** - Book highlights and annotations

## 📋 Prerequisites

Before you begin, ensure you have:

- **Node.js 18+** and npm/pnpm/yarn
- **PostgreSQL 16+** with pgvector extension
- **Python 3.8+** (for import tools)
- **Docker** (optional, for local database)

### Required API Keys

You need **at least one** AI provider:

| Service | Required | Purpose | Get Key |
|---------|----------|---------|---------|
| **OpenAI** | Recommended | Embeddings + Summarization | [platform.openai.com](https://platform.openai.com/) |
| **Google Gemini** | Alternative | Embeddings + Summarization | [ai.google.dev](https://ai.google.dev/) |

**Optional:**
- **Vercel Blob** - For image/audio file uploads ([vercel.com/dashboard](https://vercel.com/dashboard))

## 🚀 Installation & Setup

### 1. Clone the Repository

```bash
git clone https://github.com/Minoo7/gatherly-new.git
cd gatherly-new
```

### 2. Install Dependencies

```bash
npm install
# or
pnpm install
# or
yarn install
```

### 3. Set Up the Database

**Option A: Docker (Recommended for Development)**

```bash
# Start PostgreSQL with pgvector
docker-compose up -d

# Database will be available at:
# Host: localhost:5432
# Database: gatherly
# User: postgres
# Password: password
```

**Option B: Local PostgreSQL**

Install PostgreSQL 16+ and the pgvector extension:

```bash
# macOS (Homebrew)
brew install postgresql@16 pgvector

# Ubuntu/Debian
sudo apt install postgresql-16 postgresql-16-pgvector

# Then create the database
createdb gatherly
psql gatherly -c "CREATE EXTENSION vector;"
```

### 4. Configure Environment Variables

Create a `.env` file in the root directory:

```env
# Database (required)
DATABASE_URL="postgresql://postgres:password@localhost:5432/gatherly"

# AI Provider (choose one or both)
OPENAI_API_KEY="sk-proj-..."           # Recommended
GEMINI_API_KEY="AI..."                 # Alternative

# File Storage (optional, for image/audio uploads)
BLOB_READ_WRITE_TOKEN="vercel_blob_..." 

# Authentication (for production)
NEXTAUTH_SECRET="your-secret-here"     # Generate with: openssl rand -base64 32
NEXTAUTH_URL="http://localhost:3001"

# Siri Shortcut API (optional)
SHORTCUT_API_KEY="your-shortcut-key"   # Generate with: openssl rand -base64 32

# App Config
NEXT_PUBLIC_APP_URL="http://localhost:3001"
```

### 5. Initialize the Database

```bash
# Generate migration files
npm run db:generate

# Apply migrations to database
npm run db:push

# (Optional) Open Drizzle Studio to browse data
npm run db:studio
```

### 6. Start the Development Server

```bash
npm run dev
```

Open [http://localhost:3001](http://localhost:3001) in your browser.

## 📁 Project Structure

```
gatherly-new/
├── src/
│   ├── app/                    # Next.js App Router
│   │   ├── (dashboard)/       # Main app pages (ranking, search, settings)
│   │   │   ├── page.tsx       # Dashboard home
│   │   │   ├── ranking/       # Head-to-head comparison UI
│   │   │   ├── search/        # Search and browse
│   │   │   ├── top-20/        # Highest-ranked items
│   │   │   ├── settings/      # User preferences
│   │   │   └── recently-deleted/ # Trash/recovery
│   │   ├── api/               # API routes
│   │   │   ├── content/       # CRUD for content items
│   │   │   ├── ranking/       # Tournament & comparisons
│   │   │   ├── search/        # Full-text & semantic search
│   │   │   ├── import/        # Batch import endpoint
│   │   │   └── trash/         # Soft-delete operations
│   │   ├── login/             # Authentication (currently mocked)
│   │   └── layout.tsx         # Root layout
│   ├── components/            # React components
│   │   ├── ui/               # Radix UI + shadcn components
│   │   └── ...               # App-specific components
│   └── lib/                   # Core business logic
│       ├── db/               # Database schema & queries
│       │   └── schema.ts     # Drizzle schema definitions
│       ├── ai/               # AI integration (OpenAI/Gemini)
│       ├── ranking/          # ELO & tournament logic
│       ├── search/           # Search algorithms
│       ├── content/          # Content processing
│       └── config.ts         # Environment validation
├── import-tools/              # Python CLI tools
│   ├── youtube/              # Export YouTube playlists
│   ├── reddit/               # Export saved Reddit posts
│   ├── readwise/             # Export Readwise highlights
│   └── common/               # Shared utilities
├── docs/                      # Additional documentation
│   ├── implementation-gaps.md # Known limitations & TODOs
│   ├── ranking-confidence.md  # Ranking algorithm details
│   └── siri-shortcut-api.md   # iOS Shortcuts integration
├── drizzle/                   # Database migrations
├── public/                    # Static assets
├── docker-compose.yml         # PostgreSQL + pgvector
└── package.json              # Dependencies & scripts
```

## 📥 Importing Content

### Import Tools (Batch Imports)

Gatherly includes Python CLI tools to export content from external platforms:

```bash
cd import-tools/youtube
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt

# Export YouTube Watch Later playlist
python export.py --watch-later

# Import to Gatherly
curl -X POST http://localhost:3001/api/import \
  -H "Content-Type: application/json" \
  -d @youtube_export_*.json
```

**Supported Platforms:**
- **YouTube** - Playlists, Watch Later
- **Reddit** - Saved posts and comments
- **Readwise** - Highlights and annotations

See [import-tools/README.md](./import-tools/README.md) for detailed setup instructions.

### Siri Shortcuts (iOS)

Save content directly from your iPhone:

```bash
POST /api/content
Headers: X-Shortcut-Key: <your-secret-key>
Body: multipart/form-data with "content" or "file"
```

See [docs/siri-shortcut-api.md](./docs/siri-shortcut-api.md) for complete API documentation.

## 🎮 Usage Guide

### 1. Add Content

- Click **"Add Content"** button in the UI
- Enter a URL, paste text, or upload a file
- AI will automatically generate a summary and extract keywords

### 2. Rank Your Content

Navigate to **Ranking** page:

1. Two items are presented side-by-side
2. Choose which one is more valuable/important to you
3. ELO ratings update after each comparison
4. Repeat ~20-30 comparisons to establish initial rankings

### 3. View Top Items

- **Top-20 page**: See your highest-ranked content
- Items are sorted by ELO rating
- Use this as your "what to consume next" queue

### 4. Search & Filter

- **Full-text search**: Find by title or keywords
- **Semantic search**: "Find items similar to this one"
- **Filter by type**: Videos, articles, links, tasks, etc.
- **Filter by status**: Unconsumed, consumed, or deleted

### 5. Mark as Consumed

After reading/watching an item:
- Click "Mark as Consumed"
- Item is archived but preserved in the database
- Filter by "Consumed" to review your consumption history

## 🧪 Development

### Available Scripts

```bash
npm run dev          # Start dev server (port 3001)
npm run build        # Production build
npm start            # Start production server
npm run lint         # Run ESLint

# Database
npm run db:generate  # Generate Drizzle migrations
npm run db:push      # Apply schema changes
npm run db:migrate   # Run migrations
npm run db:studio    # Open Drizzle Studio GUI
```

### Code Quality

- **TypeScript** - Strict mode enabled
- **ESLint** - Next.js config + custom rules
- **Drizzle ORM** - Type-safe database queries with InferModel

### Database Schema

Key tables:

- **users** - User accounts (currently mocked)
- **content_items** - All saved content with AI metadata
- **content_comparisons** - Head-to-head ranking results
- **categories** - Content organization (optional)

See [src/lib/db/schema.ts](./src/lib/db/schema.ts) for full schema.

## 🚢 Deployment

### Vercel (Recommended)

1. Push to GitHub
2. Import to Vercel: [vercel.com/new](https://vercel.com/new)
3. Add environment variables in Vercel dashboard
4. Set up PostgreSQL:
   - [Vercel Postgres](https://vercel.com/docs/storage/vercel-postgres) (easy)
   - [Neon](https://neon.tech/) (serverless Postgres)
   - [Supabase](https://supabase.com/) (full-featured)

**Important:** Make sure your database has the **pgvector** extension enabled.

### Docker

```bash
# Build production image
docker build -t gatherly .

# Run with database
docker-compose -f docker-compose.prod.yml up
```

(Note: Production docker-compose file not included - you'll need to create one)

## 🔒 Security & Privacy

**Current State (Development):**
- Authentication is **mocked** for development
- All content belongs to a single test user
- Not suitable for multi-user production use

**Before Production:**
1. Implement real authentication (NextAuth.js recommended)
2. Add user registration and login flows
3. Ensure all queries filter by authenticated user ID
4. Set up proper session management

See [docs/implementation-gaps.md](./docs/implementation-gaps.md) for details.

## 📚 Additional Documentation

- **[Implementation Gaps](./docs/implementation-gaps.md)** - Known limitations and TODOs
- **[Ranking Confidence](./docs/ranking-confidence.md)** - How the ranking algorithm works
- **[Siri Shortcut API](./docs/siri-shortcut-api.md)** - iOS integration guide
- **[Import Tools](./import-tools/README.md)** - Batch import from external platforms

## 🤝 Contributing

Contributions are welcome! Areas that need work:

1. **Authentication** - Replace mocked auth with NextAuth.js
2. **Mobile App** - React Native companion app
3. **Browser Extension** - One-click content capture
4. **More Import Tools** - Twitter/X, Pocket, Instapaper, etc.
5. **Export Features** - Export rankings as CSV/JSON
6. **Collaborative Ranking** - Share rankings with friends

Please check [docs/implementation-gaps.md](./docs/implementation-gaps.md) for a full list of planned features.

## 📝 License

This project is private and not currently licensed for public use.

## 🙏 Acknowledgments

- Built with [Next.js](https://nextjs.org/)
- UI components from [Radix UI](https://www.radix-ui.com/) and [shadcn/ui](https://ui.shadcn.com/)
- Database powered by [PostgreSQL](https://www.postgresql.org/) and [pgvector](https://github.com/pgvector/pgvector)
- AI by [OpenAI](https://openai.com/) and [Google Gemini](https://ai.google.dev/)

---

**Questions or issues?** Please open an issue on GitHub.

**Made with ❤️ for people drowning in content overload.**
