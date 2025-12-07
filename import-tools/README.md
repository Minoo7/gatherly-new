# Gatherly Import Tools

CLI tools to export content from external platforms (YouTube, Reddit, Readwise) into a standardized JSON format that can be imported into Gatherly.

## Overview

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│  YouTube API    │     │                  │     │                 │
│  Reddit API     │────▶│  Export Scripts  │────▶│  Standardized   │
│  Readwise API   │     │  (Python CLI)    │     │  JSON File      │
└─────────────────┘     └──────────────────┘     └────────┬────────┘
                                                          │
                                                          ▼
                                                ┌─────────────────┐
                                                │  POST /api/     │
                                                │  import         │
                                                └────────┬────────┘
                                                          │
                                                          ▼
                                                ┌─────────────────┐
                                                │  Gatherly DB    │
                                                └─────────────────┘
```

**Key Benefits:**
- Decoupled from main app (no OAuth complexity in Gatherly codebase)
- Runs locally on your machine
- Each tool is independent and self-contained
- Standardized JSON format works with the existing `/api/import` endpoint

## Quick Start

### 1. Choose a Tool

| Tool | Difficulty | What it exports |
|------|------------|-----------------|
| [YouTube](./youtube/) | Easy | Playlists (including Watch Later) |
| [Reddit](./reddit/) | Easy | Saved posts and comments |
| [Readwise](./readwise/) | Very Easy | Highlights from books, articles, etc. |

### 2. Set Up the Tool

Each tool has its own folder with a README. General setup:

```bash
cd import-tools/youtube  # or reddit, readwise

# Create virtual environment
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure credentials (see tool-specific README)
# ...

# Run export
python export.py
```

### 3. Import to Gatherly

After exporting, import the JSON file:

```bash
curl -X POST http://localhost:3000/api/import \
  -H "Content-Type: application/json" \
  -d @youtube_export_PLxxxxx.json
```

The import endpoint will:
- **Deduplicate** items by platform + ID (safe to re-import)
- **Map content types** correctly (video, link, image, text)
- **Preserve timestamps** from the original platform
- **Store metadata** for future use

## Standardized JSON Format

All export tools produce this exact format, which matches what `/api/import` expects:

```json
{
  "version": "1.0",
  "source": "youtube",
  "exportedAt": "2024-01-15T10:30:00+00:00",
  "items": [
    {
      "sourceId": "unique_platform_id",
      "url": "https://...",
      "title": "Item Title",
      "content": "Description or full text",
      "type": "video",
      "timestamp": "2024-01-15T10:00:00+00:00",
      "thumbnailUrl": "https://...",
      "metadata": {
        "author": "Creator Name",
        "platform_specific": "values"
      }
    }
  ]
}
```

### Field Reference

| Field | Type | Description |
|-------|------|-------------|
| `version` | string | Always `"1.0"` |
| `source` | string | `"youtube"`, `"reddit"`, or `"readwise"` |
| `exportedAt` | string | ISO-8601 UTC timestamp of export |
| `items` | array | List of content items |
| `items[].sourceId` | string | Unique ID from source platform |
| `items[].url` | string | URL to original content |
| `items[].title` | string | Title or heading |
| `items[].content` | string | Description, text, or transcript |
| `items[].type` | string | `"video"`, `"link"`, `"image"`, or `"text"` |
| `items[].timestamp` | string | ISO-8601 UTC timestamp |
| `items[].thumbnailUrl` | string\|null | Thumbnail image URL |
| `items[].metadata` | object | Platform-specific metadata |

## Tool-Specific Guides

### YouTube

Exports playlists using the YouTube Data API with OAuth.

```bash
cd youtube
python export.py                      # Interactive selection
python export.py --playlist-id PLxxx  # Specific playlist
python export.py --watch-later        # Watch Later playlist
python export.py --max-items 50       # Limit items
```

**Setup requires:** Google Cloud project with YouTube Data API enabled.

See [youtube/README.md](./youtube/README.md) for full setup instructions.

### Reddit

Exports saved posts and comments using the Reddit API (PRAW).

```bash
cd reddit
python export.py                  # All saved items
python export.py --posts-only     # Only posts
python export.py --comments-only  # Only comments
python export.py --limit 100      # Limit items
```

**Setup requires:** Reddit app credentials (script type).

See [reddit/README.md](./reddit/README.md) for full setup instructions.

### Readwise

Exports highlights using the Readwise API.

```bash
cd readwise
READWISE_TOKEN=xxx python export.py                    # All highlights
READWISE_TOKEN=xxx python export.py --limit 100        # Limit items
READWISE_TOKEN=xxx python export.py --updated-after 2024-01-01  # Incremental
```

**Setup requires:** Readwise access token from https://readwise.io/access_token

See [readwise/README.md](./readwise/README.md) for full setup instructions.

## Authentication Notes

### Current State (Development)

While Gatherly's authentication is mocked, all imports go to a single default user. This is fine for local development and testing.

### Future (Production)

Once real authentication is implemented, you'll need to either:
1. **Use an API token** - Pass `Authorization: Bearer <token>` header
2. **Use the web UI** - Upload JSON through a browser-based import page

The export tools remain unchanged - they only produce JSON files.

## Common Issues

### "No items found"

- Verify you have saved/Watch Later content on the platform
- Check that credentials are correct
- Try without filters (--limit, --updated-after) first

### Import says "skipped X duplicates"

This is expected behavior. Items are deduplicated by `platformSource + platformId`. Re-importing the same file is safe.

### Rate limiting

All platforms have API rate limits:
- **YouTube**: 10,000 quota units/day
- **Reddit**: 60 requests/minute
- **Readwise**: Varies, but generous for personal use

Use `--limit` for testing to avoid hitting limits.

## Development

### Shared Utilities

The `common/` folder contains shared code:

```python
from common import (
    normalize_timestamp,    # Convert various time formats to ISO-8601 UTC
    create_import_item,     # Build a standardized item dict
    create_import_data,     # Build the top-level export structure
    write_export_file,      # Write JSON with consistent formatting
)
```

### Adding a New Platform

1. Create a new folder: `import-tools/newplatform/`
2. Add `export.py`, `requirements.txt`, and `README.md`
3. Use the shared utilities from `common/`
4. Follow the same CLI pattern (argparse with --output, --limit, etc.)
5. Produce JSON matching the standardized format

### Testing

```bash
# Export a small batch
python export.py --limit 5 --output test.json

# Verify JSON structure
python -c "import json; print(json.load(open('test.json'))['items'][0])"

# Import to local Gatherly
curl -X POST http://localhost:3000/api/import \
  -H "Content-Type: application/json" \
  -d @test.json

# Verify in Gatherly UI
open http://localhost:3000
```

## File Structure

```
import-tools/
├── README.md              # This file
├── .gitignore             # Ignores credentials, tokens, exports
├── common/                # Shared utilities
│   ├── __init__.py
│   └── utils.py
├── youtube/
│   ├── export.py
│   ├── requirements.txt
│   └── README.md
├── reddit/
│   ├── export.py
│   ├── requirements.txt
│   └── README.md
└── readwise/
    ├── export.py
    ├── requirements.txt
    └── README.md
```
