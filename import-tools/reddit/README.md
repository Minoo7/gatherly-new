# Reddit Import Tool

This tool exports your Reddit saved posts and comments to a JSON format compatible with Gatherly's `/api/import` endpoint.

## Setup

### 1. Install Python Dependencies

```bash
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Create a Reddit App

1. Go to [Reddit Apps](https://www.reddit.com/prefs/apps)
2. Scroll down and click **"create another app..."** (or "create app")
3. Fill in the details:
   - **name**: `gatherly-import` (or any name you like)
   - **type**: Select **script**
   - **description**: Optional
   - **about url**: Leave blank
   - **redirect uri**: `http://localhost:8080` (required but not used)
4. Click **create app**
5. Note down:
   - **Client ID**: The string under your app name (looks like `abc123xyz`)
   - **Client Secret**: The "secret" field

### 3. Create Credentials File

Create a file named `credentials.json` in this folder:

```json
{
  "client_id": "YOUR_CLIENT_ID",
  "client_secret": "YOUR_CLIENT_SECRET",
  "username": "YOUR_REDDIT_USERNAME",
  "password": "YOUR_REDDIT_PASSWORD"
}
```

> **Note**: If you have two-factor authentication enabled, you may need to use an [app password](https://www.reddit.com/prefs/update/) or disable 2FA temporarily.

## Usage

### Basic Export

```bash
python export.py
```

This will export all your saved posts and comments to `reddit_export.json`.

### Command Line Options

```bash
# Limit number of items (useful for testing)
python export.py --limit 100

# Only export posts (no comments)
python export.py --posts-only

# Only export comments (no posts)
python export.py --comments-only

# Custom output filename
python export.py --output my_saves.json

# Combine options
python export.py -l 50 -p -o posts_only.json
```

### All Options

| Option | Short | Description |
|--------|-------|-------------|
| `--output` | `-o` | Output filename (default: `reddit_export.json`) |
| `--limit` | `-l` | Maximum number of items to fetch |
| `--posts-only` | `-p` | Only export saved posts |
| `--comments-only` | `-c` | Only export saved comments |

## Output Format

The tool outputs JSON matching Gatherly's import format:

```json
{
  "version": "1.0",
  "source": "reddit",
  "exportedAt": "2024-01-15T10:30:00+00:00",
  "items": [
    {
      "sourceId": "abc123",
      "url": "https://reddit.com/r/subreddit/comments/abc123/post_title/",
      "title": "Post Title",
      "content": "Post content or self-text...",
      "type": "link",
      "timestamp": "2024-01-15T10:00:00+00:00",
      "thumbnailUrl": "https://...",
      "metadata": {
        "author": "username",
        "subreddit": "subreddit",
        "score": 1234,
        "is_submission": true
      }
    },
    {
      "sourceId": "def456",
      "url": "https://reddit.com/r/subreddit/comments/abc123/post_title/def456/",
      "title": "Comment on: Post Title",
      "content": "Comment text...",
      "type": "text",
      "timestamp": "2024-01-15T11:00:00+00:00",
      "thumbnailUrl": null,
      "metadata": {
        "author": "commenter",
        "subreddit": "subreddit",
        "score": 42,
        "is_submission": false
      }
    }
  ]
}
```

### Content Types

The tool automatically detects content type:

| Reddit Content | Gatherly Type |
|---------------|---------------|
| Self/text posts | `text` |
| Link posts | `link` |
| Image posts | `image` |
| Video posts | `video` |
| Comments | `text` |

## Importing to Gatherly

After exporting, import the JSON file into Gatherly:

```bash
curl -X POST http://localhost:3000/api/import \
  -H "Content-Type: application/json" \
  -d @reddit_export.json
```

The import endpoint will:
- Skip duplicate items (based on Reddit post/comment ID)
- Map content types correctly
- Preserve timestamps and metadata

## Troubleshooting

### "Authentication failed"

- Double-check your client_id and client_secret
- Ensure your Reddit username and password are correct
- If you have 2FA enabled, try using an app password

### "Rate limited"

Reddit limits API requests. The tool handles pagination automatically, but if you have many saved items:
- Wait a few minutes and try again
- Use `--limit` to export in smaller batches

### "credentials.json not found"

Create the credentials file as described in the Setup section.

### Limited to ~1000 items

Reddit's API limits the number of saved items you can retrieve to approximately 1000. This is a Reddit limitation, not a tool limitation.

## Security Notes

- Keep your `credentials.json` secure and never commit it to version control
- The tool runs locally and only communicates with Reddit's API
- Consider revoking the app access after you're done: https://www.reddit.com/prefs/apps
