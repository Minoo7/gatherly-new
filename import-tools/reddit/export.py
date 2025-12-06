import os
import json
import praw
from datetime import datetime, timezone

def export_reddit_saved():
    """
    Export Reddit saved posts to Gatherly JSON format
    """
    # Load credentials
    if not os.path.exists('credentials.json'):
        print("Error: credentials.json not found.")
        print("Please create a credentials.json file with: client_id, client_secret, username, password")
        return

    with open('credentials.json', 'r') as f:
        creds = json.load(f)

    try:
        reddit = praw.Reddit(
            client_id=creds['client_id'],
            client_secret=creds['client_secret'],
            user_agent="gatherly_import_tool/1.0",
            username=creds['username'],
            password=creds['password']
        )
        
        # Verify authentication
        print(f"Authenticated as: {reddit.user.me()}")
        
    except Exception as e:
        print(f"Authentication failed: {e}")
        return

    print("Fetching saved items...")
    saved_items = []
    
    try:
        # Fetch saved items (posts and comments)
        # limit=None fetches all saved items. Reddit API limits might apply (usually 1000 items).
        for item in reddit.user.me().saved(limit=None):
            # Determine if it's a Submission (post) or Comment
            is_submission = isinstance(item, praw.models.Submission)
            
            # Common fields
            source_id = item.id
            created_utc = item.created_utc
            timestamp = datetime.fromtimestamp(created_utc, tz=timezone.utc).isoformat()
            
            if is_submission:
                title = item.title
                content = item.selftext
                url = f"https://reddit.com{item.permalink}"
                author = str(item.author) if item.author else "[deleted]"
                subreddit = str(item.subreddit)
                
                # Try to get a thumbnail
                thumbnail = None
                if hasattr(item, 'thumbnail') and item.thumbnail and item.thumbnail.startswith('http'):
                    thumbnail = item.thumbnail
                
                # Handle external links vs text posts
                item_type = 'link' if not item.is_self else 'text'
                
                # Refine type based on hints
                if hasattr(item, 'post_hint'):
                    if item.post_hint == 'image':
                        item_type = 'image'
                    elif item.post_hint == 'hosted:video':
                        item_type = 'video'
                elif hasattr(item, 'is_video') and item.is_video:
                    item_type = 'video'

            else: # Comment
                # For comments, we might want the context of the post
                title = f"Comment on: {item.submission.title}"
                content = item.body
                url = f"https://reddit.com{item.permalink}"
                author = str(item.author) if item.author else "[deleted]"
                subreddit = str(item.subreddit)
                thumbnail = None
                item_type = 'text'

            saved_items.append({
                'sourceId': source_id,
                'url': url,
                'title': title,
                'content': content,
                'type': item_type,
                'timestamp': timestamp,
                'thumbnailUrl': thumbnail,
                'metadata': {
                    'author': author,
                    'subreddit': subreddit,
                    'score': item.score,
                    'is_submission': is_submission
                }
            })
            
            if len(saved_items) % 10 == 0:
                print(f"Fetched {len(saved_items)} items...", end='\r')

    except Exception as e:
        print(f"\nError fetching saved items: {e}")
        return

    # Export to JSON
    output = {
        'version': '1.0',
        'source': 'reddit',
        'exportedAt': datetime.now(timezone.utc).isoformat(),
        'items': saved_items
    }
    
    with open('reddit_export.json', 'w', encoding='utf-8') as f:
        json.dump(output, f, indent=2, ensure_ascii=False)
    
    print(f"\nExported {len(saved_items)} items to reddit_export.json")

if __name__ == '__main__':
    export_reddit_saved()
