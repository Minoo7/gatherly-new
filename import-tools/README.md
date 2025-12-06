# Gatherly Import Tools

## Overview

The Import Tool is a separate project designed to extract content from external platforms and export it as a standardized JSON format for Gatherly to import.

**Purpose:** Extract content from external platforms → JSON export
**Can be:** Python CLI, Node.js script, or browser extension
**Outputs:** Standardized JSON format for Gatherly import
**Handles:** OAuth flows, API rate limits, data transformation

## Benefits

- Decoupled from main app (no OAuth complexity in main codebase)
- Can run locally or as separate service
- Easier to maintain and debug
- Can be Python/Node.js/Browser Extension
- Users can run on-demand vs automatic syncing

## Architecture

### Import Tool Specification (JSON Output)

```json
{
  "version": "1.0",
  "source": "youtube" | "reddit" | "twitter" | "instagram" | "tiktok" | "readwise",
  "exportedAt": "2024-01-15T10:30:00Z",
  "items": [
    {
      "sourceId": "unique_platform_id", // e.g., YouTube video ID
      "url": "https://...",
      "title": "Item Title",
      "content": "Full text content or description",
      "type": "video" | "link" | "image" | "text",
      "timestamp": "2024-01-15T10:00:00Z",
      "thumbnailUrl": "https://...",
      "metadata": {
        "author": "Username",
        "duration": 600,
        "platform_specific_field": "value"
      }
    }
  ]
}
```

### Example: YouTube Import Tool (Python)

```python
# youtube_import_tool.py
import os
import json
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from datetime import datetime

def export_youtube_watch_later():
    """
    Export YouTube Watch Later playlist to Gatherly JSON format
    """
    # OAuth 2.0 setup
    creds = Credentials.from_authorized_user_file('token.json')
    youtube = build('youtube', 'v3', credentials=creds)
    
    # Get Watch Later playlist
    playlists = youtube.playlists().list(
        part='id,snippet',
        mine=True
    ).execute()
    
    watch_later = next(
        (p for p in playlists['items'] if p['snippet']['title'] == 'Watch Later'),
        None
    )
    
    if not watch_later:
        print("Watch Later playlist not found")
        return
    
    # Get all videos
    videos = []
    next_page_token = None
    
    while True:
        playlist_items = youtube.playlistItems().list(
            part='snippet,contentDetails',
            playlistId=watch_later['id'],
            maxResults=50,
            pageToken=next_page_token
        ).execute()
        
        for item in playlist_items['items']:
            video_id = item['contentDetails']['videoId']
            snippet = item['snippet']
            
            videos.append({
                'sourceId': video_id,
                'url': f'https://youtube.com/watch?v={video_id}',
                'title': snippet['title'],
                'content': snippet['description'],
                'type': 'video',
                'timestamp': snippet['publishedAt'],
                'thumbnailUrl': snippet['thumbnails']['high']['url'],
                'metadata': {
                    'author': snippet['channelTitle'],
                    'channelId': snippet['channelId'],
                }
            })
        
        next_page_token = playlist_items.get('nextPageToken')
        if not next_page_token:
            break
    
    # Export to JSON
    output = {
        'version': '1.0',
        'source': 'youtube',
        'exportedAt': datetime.utcnow().isoformat() + 'Z',
        'items': videos
    }
    
    with open('youtube_export.json', 'w', encoding='utf-8') as f:
        json.dump(output, f, indent=2, ensure_ascii=False)
    
    print(f"Exported {len(videos)} videos to youtube_export.json")

if __name__ == '__main__':
    export_youtube_watch_later()
```

## Tools to Build (Priority Order)

1. **YouTube** (easiest, best API)
    - Python script with OAuth
    - Exports Watch Later + custom playlists
    - ~100 lines of code

2. **Reddit** (moderate difficulty)
    - Python script with OAuth
    - Exports saved posts + comments
    - ~150 lines of code

3. **Readwise** (very easy)
    - Simple API token
    - Exports highlights + articles
    - ~50 lines of code

4. **Twitter/X** (hard - expensive API)
    - May need manual export
    - Or scraping tool
    - ~200 lines of code

5. **Instagram** (very hard - limited API)
    - Likely needs manual export
    - Or browser extension scraper

6. **TikTok** (hard - requires approval)
    - Needs developer account
    - May need manual export

**Recommendation:** Build YouTube + Reddit + Readwise tools first. For others, support manual JSON imports where users export their data manually.

## Development Workflow

```bash
# Each import tool is independent
cd import-tools/youtube

# Setup Python virtual environment
python -m venv venv
source venv/bin/activate  # or `venv\Scripts\activate` on Windows

# Install dependencies
pip install google-api-python-client google-auth-httplib2 google-auth-oauthlib

# Configure OAuth (see tool README)
# Run export
python export.py

# Import into Gatherly
curl -X POST http://localhost:3000/api/import \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_API_TOKEN" \
  -d @youtube_export.json
```
