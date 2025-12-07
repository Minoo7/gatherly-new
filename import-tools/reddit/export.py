#!/usr/bin/env python3
"""
Reddit Import Tool for Gatherly

Exports your Reddit saved posts and comments to a JSON format
compatible with Gatherly's /api/import endpoint.

Usage:
    python export.py                          # Export all saved items
    python export.py --limit 100              # Limit to 100 items
    python export.py --posts-only             # Only export posts
    python export.py --comments-only          # Only export comments
    python export.py --output my_saves.json   # Custom output filename

Requirements:
    - credentials.json with Reddit API credentials
    - See README.md for setup instructions
"""

import os
import sys
import json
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

# Conditional imports for PRAW
try:
    import praw
except ImportError:
    print("Error: PRAW not installed.")
    print("Run: pip install -r requirements.txt")
    sys.exit(1)


def load_credentials():
    """
    Load Reddit API credentials from credentials.json.
    
    Returns:
        Dict with client_id, client_secret, username, password, or None if error
    """
    if not os.path.exists('credentials.json'):
        print("Error: credentials.json not found.")
        print("")
        print("Create a credentials.json file with your Reddit API credentials:")
        print('{')
        print('  "client_id": "YOUR_CLIENT_ID",')
        print('  "client_secret": "YOUR_CLIENT_SECRET",')
        print('  "username": "YOUR_REDDIT_USERNAME",')
        print('  "password": "YOUR_REDDIT_PASSWORD"')
        print('}')
        print("")
        print("To get API credentials:")
        print("1. Go to https://www.reddit.com/prefs/apps")
        print("2. Click 'create another app...'")
        print("3. Select 'script' as the type")
        print("4. Use http://localhost:8080 as redirect URI")
        print("5. Copy the client ID (under app name) and secret")
        return None
    
    try:
        with open('credentials.json', 'r') as f:
            creds = json.load(f)
        
        required = ['client_id', 'client_secret', 'username', 'password']
        missing = [k for k in required if k not in creds or not creds[k]]
        
        if missing:
            print(f"Error: Missing credentials: {', '.join(missing)}")
            return None
        
        return creds
    except json.JSONDecodeError as e:
        print(f"Error: Invalid JSON in credentials.json: {e}")
        return None
    except Exception as e:
        print(f"Error reading credentials.json: {e}")
        return None


def get_reddit_client(creds):
    """
    Create an authenticated Reddit client.
    
    Returns:
        praw.Reddit instance, or None if authentication fails
    """
    try:
        reddit = praw.Reddit(
            client_id=creds['client_id'],
            client_secret=creds['client_secret'],
            user_agent="gatherly_import_tool/1.0 (https://github.com/gatherly)",
            username=creds['username'],
            password=creds['password']
        )
        
        # Verify authentication
        user = reddit.user.me()
        print(f"Authenticated as: u/{user.name}")
        return reddit
        
    except Exception as e:
        print(f"Authentication failed: {e}")
        print("")
        print("Common issues:")
        print("- Incorrect client_id or client_secret")
        print("- Wrong username or password")
        print("- Two-factor authentication enabled (use app password)")
        return None


def determine_item_type(item, is_submission):
    """
    Determine the content type for an item.
    
    Returns:
        One of 'video', 'image', 'link', 'text'
    """
    if not is_submission:
        return 'text'  # Comments are always text
    
    # Check for video
    if hasattr(item, 'is_video') and item.is_video:
        return 'video'
    
    # Check post_hint for media type
    if hasattr(item, 'post_hint'):
        hint = item.post_hint
        if hint == 'image':
            return 'image'
        elif hint in ('hosted:video', 'rich:video'):
            return 'video'
        elif hint == 'link':
            return 'link'
    
    # Self posts are text
    if hasattr(item, 'is_self') and item.is_self:
        return 'text'
    
    # Default to link for submissions with URLs
    return 'link'


def get_thumbnail_url(item, is_submission):
    """
    Extract thumbnail URL from a Reddit item.
    
    Returns:
        Thumbnail URL string or None
    """
    if not is_submission:
        return None
    
    if hasattr(item, 'thumbnail') and item.thumbnail:
        thumb = item.thumbnail
        # Only return if it's a valid URL
        if thumb.startswith('http'):
            return thumb
    
    return None


def fetch_saved_items(reddit, limit=None, include_posts=True, include_comments=True):
    """
    Fetch saved items from Reddit.
    
    Args:
        reddit: Authenticated praw.Reddit instance
        limit: Maximum number of items to fetch (None for all)
        include_posts: Include saved posts
        include_comments: Include saved comments
    
    Returns:
        Tuple of (items list, stats dict)
    """
    items = []
    stats = {
        'posts': 0,
        'comments': 0,
        'skipped': 0,
    }
    
    print("Fetching saved items...")
    
    try:
        for item in reddit.user.me().saved(limit=limit):
            is_submission = isinstance(item, praw.models.Submission)
            
            # Filter by type if requested
            if is_submission and not include_posts:
                stats['skipped'] += 1
                continue
            if not is_submission and not include_comments:
                stats['skipped'] += 1
                continue
            
            try:
                # Common fields
                source_id = item.id
                created_utc = item.created_utc
                timestamp = normalize_timestamp(unix_timestamp=created_utc)
                
                if is_submission:
                    title = item.title or "Untitled Post"
                    content = item.selftext or ""
                    url = f"https://reddit.com{item.permalink}"
                    author = str(item.author) if item.author else "[deleted]"
                    subreddit = str(item.subreddit)
                    item_type = determine_item_type(item, is_submission)
                    thumbnail = get_thumbnail_url(item, is_submission)
                    score = item.score
                    stats['posts'] += 1
                    
                else:  # Comment
                    # Get parent submission title for context
                    try:
                        parent_title = item.submission.title
                    except:
                        parent_title = "Unknown Post"
                    
                    title = f"Comment on: {parent_title}"
                    content = item.body or ""
                    url = f"https://reddit.com{item.permalink}"
                    author = str(item.author) if item.author else "[deleted]"
                    subreddit = str(item.subreddit)
                    item_type = 'text'
                    thumbnail = None
                    score = item.score
                    stats['comments'] += 1
                
                # Create standardized import item
                import_item = create_import_item(
                    source_id=source_id,
                    url=url,
                    title=title,
                    content=content,
                    item_type=item_type,
                    timestamp=timestamp,
                    thumbnail_url=thumbnail,
                    metadata={
                        'author': author,
                        'subreddit': subreddit,
                        'score': score,
                        'is_submission': is_submission,
                    }
                )
                items.append(import_item)
                
            except Exception as e:
                print(f"\n  Warning: Could not process item {item.id}: {e}")
                stats['skipped'] += 1
                continue
            
            # Progress update every 50 items
            total = stats['posts'] + stats['comments']
            if total % 50 == 0:
                print(f"  Fetched {total} items ({stats['posts']} posts, {stats['comments']} comments)...", end='\r')
        
        print()  # Clear progress line
        return items, stats
        
    except Exception as e:
        print(f"\nError fetching saved items: {e}")
        return items, stats


def export_reddit_saved(
    output=None,
    limit=None,
    posts_only=False,
    comments_only=False,
):
    """
    Main export function.
    
    Args:
        output: Output filename (auto-generated if not provided)
        limit: Maximum number of items to export
        posts_only: Only export saved posts
        comments_only: Only export saved comments
    
    Returns:
        True if export succeeded, False otherwise
    """
    # Load credentials
    creds = load_credentials()
    if not creds:
        return False
    
    # Authenticate
    reddit = get_reddit_client(creds)
    if not reddit:
        return False
    
    # Determine what to include
    include_posts = not comments_only
    include_comments = not posts_only
    
    if posts_only:
        print("Exporting posts only...")
    elif comments_only:
        print("Exporting comments only...")
    else:
        print("Exporting all saved items...")
    
    if limit:
        print(f"Limit: {limit} items")
    
    # Fetch items
    items, stats = fetch_saved_items(
        reddit,
        limit=limit,
        include_posts=include_posts,
        include_comments=include_comments,
    )
    
    if not items:
        print("No items found to export.")
        return False
    
    # Build export data
    export_data = create_import_data(source='reddit', items=items)
    
    # Determine output filename
    if not output:
        output = "reddit_export.json"
    
    # Write output
    write_export_file(export_data, output)
    
    # Print summary
    print(f"\nSummary:")
    print(f"  Posts: {stats['posts']}")
    print(f"  Comments: {stats['comments']}")
    if stats['skipped'] > 0:
        print(f"  Skipped: {stats['skipped']}")
    
    print(f"\nTo import into Gatherly:")
    print(f"  curl -X POST http://localhost:3000/api/import \\")
    print(f"    -H 'Content-Type: application/json' \\")
    print(f"    -d @{output}")
    
    return True


def main():
    parser = argparse.ArgumentParser(
        description='Export Reddit saved posts and comments to Gatherly-compatible JSON format',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python export.py                      Export all saved items
  python export.py --limit 100          Limit to 100 items
  python export.py --posts-only         Only export posts (no comments)
  python export.py --comments-only      Only export comments (no posts)
  python export.py -o my_saves.json     Custom output filename

Setup:
  1. Go to https://www.reddit.com/prefs/apps
  2. Create a 'script' type application
  3. Create credentials.json with client_id, client_secret, username, password
  4. Run this script
        """
    )
    
    parser.add_argument(
        '--output', '-o',
        help='Output filename (default: reddit_export.json)'
    )
    parser.add_argument(
        '--limit', '-l',
        type=int,
        help='Maximum number of items to export'
    )
    parser.add_argument(
        '--posts-only', '-p',
        action='store_true',
        help='Only export saved posts (no comments)'
    )
    parser.add_argument(
        '--comments-only', '-c',
        action='store_true',
        help='Only export saved comments (no posts)'
    )
    
    args = parser.parse_args()
    
    # Validate arguments
    if args.posts_only and args.comments_only:
        parser.error("Cannot use both --posts-only and --comments-only")
    
    success = export_reddit_saved(
        output=args.output,
        limit=args.limit,
        posts_only=args.posts_only,
        comments_only=args.comments_only,
    )
    
    sys.exit(0 if success else 1)


if __name__ == '__main__':
    main()
