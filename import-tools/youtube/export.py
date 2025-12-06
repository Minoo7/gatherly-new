import os
import json
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from datetime import datetime, timezone

def export_youtube_playlist():
    """
    Export a YouTube playlist to Gatherly JSON format
    """
    # OAuth 2.0 setup
    creds = None
    if os.path.exists('token.json'):
        creds = Credentials.from_authorized_user_file('token.json')
    
    if not creds or not creds.valid:
        from google_auth_oauthlib.flow import InstalledAppFlow
        from google.auth.transport.requests import Request
        
        SCOPES = ['https://www.googleapis.com/auth/youtube.readonly']
        
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            if not os.path.exists('credentials.json'):
                print("Error: credentials.json not found. Please download it from Google Cloud Console.")
                return
            flow = InstalledAppFlow.from_client_secrets_file('credentials.json', SCOPES)
            creds = flow.run_local_server(port=0)
            
        # Save the credentials for the next run
        with open('token.json', 'w') as token:
            token.write(creds.to_json())

    youtube = build('youtube', 'v3', credentials=creds)
    
    # Get all playlists
    print("Fetching your playlists...")
    playlists_response = youtube.playlists().list(
        part='id,snippet,contentDetails',
        mine=True,
        maxResults=50
    ).execute()
    
    playlists = playlists_response.get('items', [])
    
    if not playlists:
        print("No playlists found.")
        return

    print("\nSelect a playlist to export:")
    for i, playlist in enumerate(playlists):
        title = playlist['snippet']['title']
        count = playlist['contentDetails']['itemCount']
        print(f"{i + 1}. {title} ({count} videos)")
    
    # Add option for Watch Later manually if not present (though usually it's not in 'mine=True' list for some accounts)
    print(f"{len(playlists) + 1}. [Manual ID] Enter a Playlist ID manually")

    while True:
        try:
            choice = input("\nEnter number: ")
            idx = int(choice) - 1
            
            if 0 <= idx < len(playlists):
                selected_playlist = playlists[idx]
                playlist_id = selected_playlist['id']
                playlist_title = selected_playlist['snippet']['title']
                break
            elif idx == len(playlists):
                playlist_id = input("Enter Playlist ID: ").strip()
                playlist_title = "Manual Playlist"
                break
            else:
                print("Invalid selection. Try again.")
        except ValueError:
            print("Please enter a number.")

    print(f"\nFetching videos from playlist: {playlist_title} ({playlist_id})")
    
    # Get all videos
    videos = []
    next_page_token = None
    
    try:
        while True:
            playlist_items = youtube.playlistItems().list(
                part='snippet,contentDetails',
                playlistId=playlist_id,
                maxResults=50,
                pageToken=next_page_token
            ).execute()
            
            for item in playlist_items['items']:
                video_id = item['contentDetails']['videoId']
                snippet = item['snippet']
                
                # Skip private/deleted videos
                if snippet['title'] == 'Private video' or snippet['title'] == 'Deleted video':
                    continue

                thumbnail = snippet['thumbnails'].get('high', snippet['thumbnails'].get('default', {}))
                
                videos.append({
                    'sourceId': video_id,
                    'url': f'https://youtube.com/watch?v={video_id}',
                    'title': snippet['title'],
                    'content': snippet['description'],
                    'type': 'video',
                    'timestamp': snippet['publishedAt'],
                    'thumbnailUrl': thumbnail.get('url', ''),
                    'metadata': {
                        'author': snippet['channelTitle'],
                        'channelId': snippet['channelId'],
                        'playlistId': playlist_id,
                        'playlistTitle': playlist_title
                    }
                })
            
            next_page_token = playlist_items.get('nextPageToken')
            if not next_page_token:
                break
    except Exception as e:
        print(f"Error fetching playlist items: {e}")
        return

    # Export to JSON
    output = {
        'version': '1.0',
        'source': 'youtube',
        'exportedAt': datetime.now(timezone.utc).isoformat(),
        'items': videos
    }
    
    filename = f"youtube_export_{playlist_id}.json"
    with open(filename, 'w', encoding='utf-8') as f:
        json.dump(output, f, indent=2, ensure_ascii=False)
    
    print(f"Exported {len(videos)} videos to {filename}")

if __name__ == '__main__':
    export_youtube_playlist()
