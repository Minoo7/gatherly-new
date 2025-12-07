# YouTube Import Tool

This tool exports your YouTube playlists (including Watch Later) to a JSON format compatible with Gatherly's `/api/import` endpoint.

## Setup

### 1. Install Python Dependencies

```bash
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### 2. Set Up Google Cloud OAuth

To access your private playlists, you need OAuth credentials from Google Cloud:

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (or select an existing one)
3. Enable the **YouTube Data API v3**:
   - Go to "APIs & Services" → "Enable APIs and Services"
   - Search for "YouTube Data API v3" and enable it
4. Create OAuth credentials:
   - Go to "Credentials" → "Create Credentials" → "OAuth client ID"
   - If prompted, configure the OAuth consent screen first (External, add your email as test user)
   - Select **Desktop app** as the application type
   - Download the JSON file
5. Rename the downloaded file to `credentials.json` and place it in this folder

## Usage

### Interactive Mode (Default)

Run without arguments to select a playlist interactively:

```bash
python export.py
```

This will:
1. Open your browser for Google authentication (first run only)
2. List your playlists
3. Let you choose which one to export
4. Save to `youtube_export_<playlist_id>.json`

### Command Line Options

```bash
# Export a specific playlist by ID
python export.py --playlist-id PLxxxxxxxxxxxxxxxx

# Try to export Watch Later playlist
python export.py --watch-later

# Custom output filename
python export.py --output my_videos.json

# Limit number of videos (useful for testing)
python export.py --max-items 50

# Combine options
python export.py -p PLxxxxxxxxxxxxxxxx -o favorites.json -m 100
```

### Finding Playlist IDs

To find a playlist ID:
1. Go to the playlist on YouTube
2. Look at the URL: `https://www.youtube.com/playlist?list=PLxxxxxxxxxxxxxxxx`
3. The ID is the part after `list=`

> **Note**: The Watch Later playlist may not appear in your playlists list due to YouTube API limitations. You can try `--playlist-id WL` but this may not work for all accounts.

## Output Format

The tool outputs JSON matching Gatherly's import format:

```json
{
  "version": "1.0",
  "source": "youtube",
  "exportedAt": "2024-01-15T10:30:00+00:00",
  "items": [
    {
      "sourceId": "dQw4w9WgXcQ",
      "url": "https://youtube.com/watch?v=dQw4w9WgXcQ",
      "title": "Video Title",
      "content": "Video description...",
      "type": "video",
      "timestamp": "2024-01-15T10:00:00+00:00",
      "thumbnailUrl": "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
      "metadata": {
        "author": "Channel Name",
        "channelId": "UCxxxxxxxx",
        "playlistId": "PLxxxxxxxx",
        "position": 0
      }
    }
  ]
}
```

## Importing to Gatherly

After exporting, import the JSON file into Gatherly:

```bash
curl -X POST http://localhost:3000/api/import \
  -H "Content-Type: application/json" \
  -d @youtube_export_PLxxxxxxxx.json
```

The import endpoint will:
- Skip duplicate videos (based on video ID)
- Map content type correctly
- Preserve timestamps and metadata

## Troubleshooting

### "credentials.json not found"
Follow the Google Cloud setup steps above to create OAuth credentials.

### "Watch Later playlist not found"
YouTube's API doesn't expose Watch Later for all accounts. Try:
- Using `--playlist-id WL` directly
- Creating a different playlist and adding your Watch Later videos to it

### "Token refresh failed"
Delete `token.json` and run again to re-authenticate.

### Private/Deleted Videos
The tool automatically skips private and deleted videos and reports how many were skipped.
