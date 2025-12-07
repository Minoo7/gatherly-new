#!/usr/bin/env python3
"""
YouTube Import Tool for Gatherly

Exports YouTube playlists (including Watch Later) to a JSON format
compatible with Gatherly's /api/import endpoint.

Usage:
    python export.py                          # Interactive playlist selection
    python export.py --playlist-id PLxxxxx   # Export specific playlist
    python export.py --watch-later           # Try to export Watch Later playlist
    python export.py --output my_export.json # Custom output filename
    python export.py --max-items 100         # Limit number of videos

Requirements:
    - credentials.json from Google Cloud Console (YouTube Data API v3)
    - First run will open browser for OAuth authorization
"""

import os
import sys
import argparse
from datetime import datetime, timezone

# Add parent directory to path for shared utilities
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from common import (
    normalize_timestamp,
    create_import_item,
    create_import_data,
    write_export_file,
)

# Conditional imports for Google API
try:
    from google.oauth2.credentials import Credentials
    from google_auth_oauthlib.flow import InstalledAppFlow
    from google.auth.transport.requests import Request
    from googleapiclient.discovery import build
except ImportError:
    print("Error: Required packages not installed.")
    print("Run: pip install -r requirements.txt")
    sys.exit(1)


SCOPES = ['https://www.googleapis.com/auth/youtube.readonly']


def get_authenticated_service():
    """
    Authenticate with YouTube API using OAuth 2.0.
    
    Returns:
        YouTube API service object, or None if authentication fails
    """
    creds = None
    
    # Check for existing token
    if os.path.exists('token.json'):
        try:
            creds = Credentials.from_authorized_user_file('token.json', SCOPES)
        except Exception as e:
            print(f"Warning: Could not load existing token: {e}")
            creds = None
    
    # If no valid credentials, authenticate
    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            try:
                creds.refresh(Request())
                print("Refreshed authentication token.")
            except Exception as e:
                print(f"Warning: Could not refresh token: {e}")
                creds = None
        
        if not creds:
            if not os.path.exists('credentials.json'):
                print("Error: credentials.json not found.")
                print("")
                print("To set up OAuth credentials:")
                print("1. Go to https://console.cloud.google.com/")
                print("2. Create a new project (or select existing)")
                print("3. Enable the 'YouTube Data API v3'")
                print("4. Go to Credentials → Create Credentials → OAuth client ID")
                print("5. Select 'Desktop app' as application type")
                print("6. Download the JSON and save as 'credentials.json' in this folder")
                return None
            
            try:
                flow = InstalledAppFlow.from_client_secrets_file('credentials.json', SCOPES)
                creds = flow.run_local_server(port=0)
                print("Authentication successful!")
            except Exception as e:
                print(f"Error during OAuth flow: {e}")
                return None
        
        # Save credentials for next run
        try:
            with open('token.json', 'w') as token:
                token.write(creds.to_json())
        except Exception as e:
            print(f"Warning: Could not save token: {e}")
    
    try:
        return build('youtube', 'v3', credentials=creds)
    except Exception as e:
        print(f"Error building YouTube service: {e}")
        return None


def get_playlists(youtube):
    """
    Fetch all playlists for the authenticated user.
    
    Returns:
        List of playlist dicts with id, title, and itemCount
    """
    try:
        response = youtube.playlists().list(
            part='id,snippet,contentDetails',
            mine=True,
            maxResults=50
        ).execute()
        
        playlists = []
        for item in response.get('items', []):
            playlists.append({
                'id': item['id'],
                'title': item['snippet']['title'],
                'itemCount': item['contentDetails']['itemCount']
            })
        return playlists
    except Exception as e:
        print(f"Error fetching playlists: {e}")
        return []


def find_watch_later_playlist(playlists):
    """
    Find the Watch Later playlist by title.
    
    Note: Watch Later may not appear in the playlists list for all accounts
    due to YouTube API limitations.
    """
    for playlist in playlists:
        if playlist['title'].lower() == 'watch later':
            return playlist
    return None


def select_playlist_interactive(playlists):
    """
    Prompt user to select a playlist interactively.
    
    Returns:
        Tuple of (playlist_id, playlist_title), or (None, None) if cancelled
    """
    if not playlists:
        print("No playlists found for your account.")
        print("You can still enter a playlist ID manually.")
    else:
        print("\nYour playlists:")
        for i, playlist in enumerate(playlists, 1):
            print(f"  {i}. {playlist['title']} ({playlist['itemCount']} videos)")
    
    print(f"  {len(playlists) + 1}. Enter playlist ID manually")
    print(f"  {len(playlists) + 2}. Cancel")
    
    while True:
        try:
            choice = input("\nSelect an option: ").strip()
            if not choice:
                continue
            
            idx = int(choice) - 1
            
            if 0 <= idx < len(playlists):
                selected = playlists[idx]
                return selected['id'], selected['title']
            elif idx == len(playlists):
                playlist_id = input("Enter playlist ID: ").strip()
                if playlist_id:
                    return playlist_id, "Manual Playlist"
                print("No playlist ID entered.")
            elif idx == len(playlists) + 1:
                print("Cancelled.")
                return None, None
            else:
                print("Invalid selection. Try again.")
        except ValueError:
            print("Please enter a number.")
        except KeyboardInterrupt:
            print("\nCancelled.")
            return None, None


def fetch_playlist_videos(youtube, playlist_id, playlist_title=None, max_items=None):
    """
    Fetch all videos from a playlist.
    
    Args:
        youtube: Authenticated YouTube API service
        playlist_id: The playlist ID to fetch
        playlist_title: Optional playlist title for metadata
        max_items: Optional limit on number of videos to fetch
    
    Returns:
        Tuple of (videos list, skipped count)
    """
    videos = []
    skipped = 0
    next_page_token = None
    
    print(f"Fetching videos from playlist...")
    
    try:
        while True:
            response = youtube.playlistItems().list(
                part='snippet,contentDetails',
                playlistId=playlist_id,
                maxResults=50,
                pageToken=next_page_token
            ).execute()
            
            for item in response.get('items', []):
                video_id = item['contentDetails']['videoId']
                snippet = item['snippet']
                
                # Skip private/deleted videos
                if snippet['title'] in ('Private video', 'Deleted video'):
                    skipped += 1
                    continue
                
                # Get best available thumbnail
                thumbnails = snippet.get('thumbnails', {})
                thumbnail_url = None
                for quality in ['high', 'medium', 'default']:
                    if quality in thumbnails:
                        thumbnail_url = thumbnails[quality].get('url')
                        break
                
                # Create standardized import item
                video = create_import_item(
                    source_id=video_id,
                    url=f'https://youtube.com/watch?v={video_id}',
                    title=snippet.get('title', 'Untitled'),
                    content=snippet.get('description', ''),
                    item_type='video',
                    timestamp=normalize_timestamp(iso_string=snippet.get('publishedAt')),
                    thumbnail_url=thumbnail_url,
                    metadata={
                        'author': snippet.get('channelTitle', ''),
                        'channelId': snippet.get('channelId', ''),
                        'playlistId': playlist_id,
                        'playlistTitle': playlist_title,
                        'position': snippet.get('position', 0),
                    }
                )
                videos.append(video)
                
                # Check if we've hit the limit
                if max_items and len(videos) >= max_items:
                    print(f"Reached limit of {max_items} videos.")
                    return videos, skipped
            
            # Progress update
            print(f"  Fetched {len(videos)} videos...", end='\r')
            
            next_page_token = response.get('nextPageToken')
            if not next_page_token:
                break
        
        print()  # Clear the progress line
        return videos, skipped
        
    except Exception as e:
        print(f"\nError fetching playlist: {e}")
        return videos, skipped


def export_youtube_playlist(
    playlist_id=None,
    watch_later=False,
    output=None,
    max_items=None,
):
    """
    Main export function.
    
    Args:
        playlist_id: Specific playlist ID to export
        watch_later: If True, try to find Watch Later playlist
        output: Output filename (auto-generated if not provided)
        max_items: Maximum number of videos to export
    
    Returns:
        True if export succeeded, False otherwise
    """
    # Authenticate
    youtube = get_authenticated_service()
    if not youtube:
        return False
    
    # Get playlists
    playlists = get_playlists(youtube)
    
    # Determine which playlist to export
    playlist_title = None
    
    if playlist_id:
        playlist_title = "Exported Playlist"
        print(f"Using provided playlist ID: {playlist_id}")
    elif watch_later:
        wl = find_watch_later_playlist(playlists)
        if wl:
            playlist_id = wl['id']
            playlist_title = wl['title']
            print(f"Found Watch Later playlist: {playlist_id}")
        else:
            print("Watch Later playlist not found in your playlists list.")
            print("Note: YouTube API may not expose Watch Later for all accounts.")
            print("Try using --playlist-id WL (the default Watch Later ID) or")
            print("find your Watch Later playlist URL and extract the ID.")
            return False
    else:
        # Interactive selection
        playlist_id, playlist_title = select_playlist_interactive(playlists)
        if not playlist_id:
            return False
    
    # Fetch videos
    videos, skipped = fetch_playlist_videos(youtube, playlist_id, playlist_title, max_items)
    
    if not videos:
        print("No videos found in playlist.")
        if skipped > 0:
            print(f"({skipped} private/deleted videos were skipped)")
        return False
    
    # Build export data
    export_data = create_import_data(source='youtube', items=videos)
    
    # Determine output filename
    if not output:
        safe_id = playlist_id.replace('/', '_').replace('\\', '_')
        output = f"youtube_export_{safe_id}.json"
    
    # Write output
    write_export_file(export_data, output)
    
    if skipped > 0:
        print(f"({skipped} private/deleted videos were skipped)")
    
    print(f"\nTo import into Gatherly:")
    print(f"  curl -X POST http://localhost:3000/api/import \\")
    print(f"    -H 'Content-Type: application/json' \\")
    print(f"    -d @{output}")
    
    return True


def main():
    parser = argparse.ArgumentParser(
        description='Export YouTube playlists to Gatherly-compatible JSON format',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python export.py                          Interactive playlist selection
  python export.py --playlist-id PLxxx      Export specific playlist
  python export.py --watch-later            Export Watch Later playlist
  python export.py --output videos.json     Custom output filename
  python export.py --max-items 50           Limit to 50 videos

Setup:
  1. Go to https://console.cloud.google.com/
  2. Create a project and enable YouTube Data API v3
  3. Create OAuth credentials (Desktop app)
  4. Download as credentials.json in this folder
  5. Run this script - it will open browser for authorization
        """
    )
    
    parser.add_argument(
        '--playlist-id', '-p',
        help='YouTube playlist ID to export'
    )
    parser.add_argument(
        '--watch-later', '-w',
        action='store_true',
        help='Export Watch Later playlist (may not work for all accounts)'
    )
    parser.add_argument(
        '--output', '-o',
        help='Output filename (default: youtube_export_<playlist_id>.json)'
    )
    parser.add_argument(
        '--max-items', '-m',
        type=int,
        help='Maximum number of videos to export'
    )
    
    args = parser.parse_args()
    
    # Validate arguments
    if args.playlist_id and args.watch_later:
        parser.error("Cannot use both --playlist-id and --watch-later")
    
    success = export_youtube_playlist(
        playlist_id=args.playlist_id,
        watch_later=args.watch_later,
        output=args.output,
        max_items=args.max_items,
    )
    
    sys.exit(0 if success else 1)


if __name__ == '__main__':
    main()
