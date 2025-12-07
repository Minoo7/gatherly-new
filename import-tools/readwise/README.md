# Readwise Import Tool

This tool exports your Readwise highlights to a JSON format compatible with Gatherly's `/api/import` endpoint.

## Setup

### 1. Install Python Dependencies

```bash
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Get Your Readwise API Token

1. Log in to [Readwise](https://readwise.io/)
2. Go to [Access Token page](https://readwise.io/access_token)
3. Copy your access token

### 3. Set the Token

**Option A: Environment Variable (recommended)**

```bash
export READWISE_TOKEN='your_access_token_here'
```

**Option B: Create a .env file**

Create a file named `.env` in this folder:

```
READWISE_TOKEN=your_access_token_here
```

## Usage

### Basic Export

```bash
python export.py
```

This will export all your Readwise highlights to `readwise_export.json`.

### Command Line Options

```bash
# Limit number of highlights
python export.py --limit 100

# Only export highlights updated after a specific date
python export.py --updated-after 2024-01-01

# Custom output filename
python export.py --output my_highlights.json

# Skip fetching extra book details (faster)
python export.py --no-books

# Combine options
python export.py -l 50 -u 2024-01-01 -o recent.json
```

### All Options

| Option | Short | Description |
|--------|-------|-------------|
| `--output` | `-o` | Output filename (default: `readwise_export.json`) |
| `--limit` | `-l` | Maximum number of highlights to fetch |
| `--updated-after` | `-u` | Only fetch highlights updated after this date (YYYY-MM-DD) |
| `--page-size` | `-p` | Highlights per API request (default: 100, max: 1000) |
| `--no-books` | | Skip fetching additional book/source details |

## Output Format

The tool outputs JSON matching Gatherly's import format:

```json
{
  "version": "1.0",
  "source": "readwise",
  "exportedAt": "2024-01-15T10:30:00+00:00",
  "items": [
    {
      "sourceId": "123456",
      "url": "https://example.com/article",
      "title": "Highlight from: Book Title",
      "content": "The highlighted text from the book...\n\n---\nNote: My personal note",
      "type": "text",
      "timestamp": "2024-01-15T10:00:00+00:00",
      "thumbnailUrl": "https://images.example.com/cover.jpg",
      "metadata": {
        "author": "Author Name",
        "source_type": "books",
        "book_id": 12345,
        "book_title": "Book Title",
        "location": 1234,
        "location_type": "page",
        "tags": ["tag1", "tag2"],
        "color": "yellow"
      }
    }
  ]
}
```

### Source Types

Readwise highlights can come from various sources:

| Source Type | Description |
|-------------|-------------|
| `books` | Kindle books, physical books |
| `articles` | Web articles (Instapaper, Pocket, etc.) |
| `tweets` | Twitter/X posts |
| `podcasts` | Podcast highlights (with compatible apps) |
| `supplementals` | Readwise Daily Review content |

## Importing to Gatherly

After exporting, import the JSON file into Gatherly:

```bash
curl -X POST http://localhost:3000/api/import \
  -H "Content-Type: application/json" \
  -d @readwise_export.json
```

The import endpoint will:
- Skip duplicate highlights (based on Readwise highlight ID)
- Preserve all metadata
- Store highlights as text content type

## Incremental Sync

To do incremental exports (only new/updated highlights):

```bash
# First export - save all highlights
python export.py --output readwise_full.json

# Later exports - only get updates since a date
python export.py --updated-after 2024-06-01 --output readwise_updates.json
```

The import endpoint will automatically skip duplicates, so it's safe to re-import.

## Troubleshooting

### "READWISE_TOKEN not set"

Make sure you've set the environment variable or created a `.env` file:

```bash
# Check if it's set
echo $READWISE_TOKEN

# Set it for current session
export READWISE_TOKEN='your_token'
```

### "Invalid token"

- Verify your token at https://readwise.io/access_token
- Make sure there are no extra spaces or quotes
- Try generating a new token

### "No highlights found"

- Make sure you have highlights in your Readwise account
- Check if `--updated-after` is filtering out all highlights
- Try without any filters first

### Rate Limiting

The Readwise API has rate limits. If you see errors:
- Wait a few minutes and try again
- Use `--page-size` with a smaller value (e.g., 50)
- Use `--limit` to export in smaller batches

## Security Notes

- Keep your access token secure
- The `.env` file is gitignored by default
- The token only provides read access to your highlights
- You can revoke the token at https://readwise.io/access_token
