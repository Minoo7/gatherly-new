#!/usr/bin/env python3
"""
Readwise Import Tool for Gatherly

Exports your Readwise highlights to a JSON format
compatible with Gatherly's /api/import endpoint.

Usage:
    READWISE_TOKEN=xxx python export.py                    # Export all highlights
    READWISE_TOKEN=xxx python export.py --limit 100        # Limit to 100 highlights
    READWISE_TOKEN=xxx python export.py --updated-after 2024-01-01
    READWISE_TOKEN=xxx python export.py --output my_highlights.json

Requirements:
    - READWISE_TOKEN environment variable set to your Readwise access token
    - Get your token at: https://readwise.io/access_token

Note: You can also create a .env file with READWISE_TOKEN=your_token
"""

import os
import sys
import argparse
from datetime import datetime, timezone
from urllib.parse import urlencode

# Add parent directory to path for shared utilities
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from common import (
    normalize_timestamp,
    create_import_item,
    create_import_data,
    write_export_file,
)

# Conditional imports
try:
    import requests
except ImportError:
    print("Error: requests not installed.")
    print("Run: pip install -r requirements.txt")
    sys.exit(1)


READWISE_API_BASE = "https://readwise.io/api/v2"


def get_token():
    """
    Get Readwise API token from environment.
    
    Returns:
        Token string, or None if not found
    """
    # Check environment variable
    token = os.environ.get('READWISE_TOKEN')
    
    # Try loading from .env file if not in environment
    if not token and os.path.exists('.env'):
        try:
            with open('.env', 'r') as f:
                for line in f:
                    line = line.strip()
                    if line.startswith('READWISE_TOKEN='):
                        token = line.split('=', 1)[1].strip().strip('"\'')
                        break
        except Exception:
            pass
    
    if not token:
        print("Error: READWISE_TOKEN not set.")
        print("")
        print("Set your Readwise access token:")
        print("  export READWISE_TOKEN='your_token_here'")
        print("")
        print("Or create a .env file in this folder:")
        print("  READWISE_TOKEN=your_token_here")
        print("")
        print("Get your token at: https://readwise.io/access_token")
        return None
    
    return token


def verify_token(token):
    """
    Verify the token is valid by making a test API call.
    
    Returns:
        True if valid, False otherwise
    """
    try:
        response = requests.get(
            f"{READWISE_API_BASE}/auth/",
            headers={"Authorization": f"Token {token}"},
            timeout=10,
        )
        
        if response.status_code == 204:
            print("Authentication successful!")
            return True
        elif response.status_code == 401:
            print("Error: Invalid token. Please check your READWISE_TOKEN.")
            return False
        else:
            print(f"Warning: Unexpected response from auth check: {response.status_code}")
            return True  # Try anyway
            
    except requests.RequestException as e:
        print(f"Error connecting to Readwise API: {e}")
        return False


def fetch_highlights(token, limit=None, updated_after=None, page_size=100):
    """
    Fetch highlights from Readwise API.
    
    Args:
        token: Readwise API token
        limit: Maximum number of highlights to fetch (None for all)
        updated_after: Only fetch highlights updated after this date (ISO string or datetime)
        page_size: Number of highlights per API request (max 1000)
    
    Returns:
        Tuple of (highlights list, books dict)
    """
    highlights = []
    books = {}  # Cache book info by ID
    
    # Build initial params
    params = {
        'page_size': min(page_size, 1000),
    }
    
    if updated_after:
        if isinstance(updated_after, str):
            params['updated__gt'] = updated_after
        else:
            params['updated__gt'] = updated_after.isoformat()
    
    print("Fetching highlights...")
    
    page = 1
    next_url = f"{READWISE_API_BASE}/highlights/?{urlencode(params)}"
    
    try:
        while next_url:
            response = requests.get(
                next_url,
                headers={"Authorization": f"Token {token}"},
                timeout=30,
            )
            
            if response.status_code != 200:
                print(f"\nError: API returned status {response.status_code}")
                try:
                    error_detail = response.json()
                    print(f"  Detail: {error_detail}")
                except:
                    print(f"  Response: {response.text[:200]}")
                break
            
            data = response.json()
            
            for highlight in data.get('results', []):
                highlights.append(highlight)
                
                # Cache book info
                book_id = highlight.get('book_id')
                if book_id and book_id not in books:
                    # We'll fetch book details separately if needed
                    books[book_id] = {
                        'id': book_id,
                        'title': highlight.get('book', {}).get('title') if isinstance(highlight.get('book'), dict) else None,
                    }
                
                # Check limit
                if limit and len(highlights) >= limit:
                    print(f"\nReached limit of {limit} highlights.")
                    return highlights, books
            
            # Progress update
            print(f"  Fetched {len(highlights)} highlights (page {page})...", end='\r')
            
            # Get next page URL
            next_url = data.get('next')
            page += 1
        
        print()  # Clear progress line
        return highlights, books
        
    except requests.RequestException as e:
        print(f"\nError fetching highlights: {e}")
        return highlights, books


def fetch_books(token, book_ids):
    """
    Fetch book/source details for given book IDs.
    
    Returns:
        Dict mapping book_id to book info
    """
    books = {}
    
    if not book_ids:
        return books
    
    print(f"Fetching book details for {len(book_ids)} sources...")
    
    try:
        # Fetch all books (the API doesn't support filtering by ID list)
        next_url = f"{READWISE_API_BASE}/books/"
        
        while next_url:
            response = requests.get(
                next_url,
                headers={"Authorization": f"Token {token}"},
                timeout=30,
            )
            
            if response.status_code != 200:
                print(f"Warning: Could not fetch book details: {response.status_code}")
                break
            
            data = response.json()
            
            for book in data.get('results', []):
                book_id = book.get('id')
                if book_id in book_ids:
                    books[book_id] = book
                    
                    # Stop early if we have all we need
                    if len(books) >= len(book_ids):
                        return books
            
            next_url = data.get('next')
        
        return books
        
    except requests.RequestException as e:
        print(f"Warning: Error fetching book details: {e}")
        return books


def convert_highlight_to_item(highlight, book_info=None):
    """
    Convert a Readwise highlight to Gatherly ImportItem format.
    
    Args:
        highlight: Readwise highlight dict
        book_info: Optional book/source info dict
    
    Returns:
        ImportItem dict
    """
    highlight_id = str(highlight.get('id', ''))
    text = highlight.get('text', '')
    note = highlight.get('note', '')
    
    # Combine highlight text and note
    content = text
    if note:
        content = f"{text}\n\n---\nNote: {note}"
    
    # Get book/source info
    book = book_info or {}
    book_title = book.get('title') or highlight.get('title', 'Unknown Source')
    author = book.get('author') or ''
    source_url = book.get('source_url') or ''
    cover_url = book.get('cover_image_url') or None
    category = book.get('category') or 'unknown'  # books, articles, tweets, podcasts, etc.
    
    # Build a descriptive title
    if book_title and book_title != 'Unknown Source':
        title = f"Highlight from: {book_title}"
    else:
        # Use first part of highlight text as title
        title = text[:100] + '...' if len(text) > 100 else text
        title = f"Highlight: {title}"
    
    # URL: prefer source URL, fallback to Readwise highlight URL
    url = source_url
    if not url:
        # Construct Readwise URL if we have the highlight ID
        url = f"https://readwise.io/open/{highlight_id}" if highlight_id else ""
    
    # Timestamp
    highlighted_at = highlight.get('highlighted_at')
    updated_at = highlight.get('updated')
    timestamp = normalize_timestamp(iso_string=highlighted_at or updated_at)
    
    # Build metadata
    metadata = {
        'author': author,
        'source_type': category,
        'book_id': highlight.get('book_id'),
        'book_title': book_title,
    }
    
    # Add optional fields if present
    if highlight.get('location'):
        metadata['location'] = highlight['location']
    if highlight.get('location_type'):
        metadata['location_type'] = highlight['location_type']
    if highlight.get('tags'):
        metadata['tags'] = [tag.get('name') for tag in highlight['tags'] if tag.get('name')]
    if highlight.get('color'):
        metadata['color'] = highlight['color']
    
    return create_import_item(
        source_id=highlight_id,
        url=url,
        title=title,
        content=content,
        item_type='text',  # Highlights are always text
        timestamp=timestamp,
        thumbnail_url=cover_url,
        metadata=metadata,
    )


def export_readwise(
    output=None,
    limit=None,
    updated_after=None,
    page_size=100,
    include_books=True,
):
    """
    Main export function.
    
    Args:
        output: Output filename (auto-generated if not provided)
        limit: Maximum number of highlights to export
        updated_after: Only export highlights updated after this date
        page_size: API page size
        include_books: Whether to fetch additional book details
    
    Returns:
        True if export succeeded, False otherwise
    """
    # Get and verify token
    token = get_token()
    if not token:
        return False
    
    if not verify_token(token):
        return False
    
    # Fetch highlights
    highlights, book_cache = fetch_highlights(
        token,
        limit=limit,
        updated_after=updated_after,
        page_size=page_size,
    )
    
    if not highlights:
        print("No highlights found.")
        return False
    
    # Optionally fetch additional book details
    books = book_cache.copy()  # Start with cached book info from highlights
    if include_books:
        book_ids = set(h.get('book_id') for h in highlights if h.get('book_id'))
        if book_ids:
            # Fetch additional book details and merge with cache
            # Fetched books take precedence, but cache provides fallback
            fetched_books = fetch_books(token, book_ids)
            # Merge: fetched books override cache, but keep cache entries not in fetched
            books.update(fetched_books)
    
    # Convert highlights to import items
    print("Converting highlights to Gatherly format...")
    items = []
    
    for highlight in highlights:
        book_id = highlight.get('book_id')
        book_info = books.get(book_id)
        
        item = convert_highlight_to_item(highlight, book_info)
        items.append(item)
    
    # Build export data
    export_data = create_import_data(source='readwise', items=items)
    
    # Determine output filename
    if not output:
        output = "readwise_export.json"
    
    # Write output
    write_export_file(export_data, output)
    
    # Print summary
    sources = set(item['metadata'].get('source_type', 'unknown') for item in items)
    print(f"\nSummary:")
    print(f"  Total highlights: {len(items)}")
    print(f"  Source types: {', '.join(sorted(sources))}")
    
    print(f"\nTo import into Gatherly:")
    print(f"  curl -X POST http://localhost:3000/api/import \\")
    print(f"    -H 'Content-Type: application/json' \\")
    print(f"    -d @{output}")
    
    return True


def main():
    parser = argparse.ArgumentParser(
        description='Export Readwise highlights to Gatherly-compatible JSON format',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  READWISE_TOKEN=xxx python export.py                      Export all highlights
  READWISE_TOKEN=xxx python export.py --limit 100          Limit to 100 highlights
  READWISE_TOKEN=xxx python export.py --updated-after 2024-01-01
  READWISE_TOKEN=xxx python export.py -o highlights.json   Custom output filename

Setup:
  1. Get your access token at: https://readwise.io/access_token
  2. Set the READWISE_TOKEN environment variable
  3. Run this script

You can also create a .env file with:
  READWISE_TOKEN=your_token_here
        """
    )
    
    parser.add_argument(
        '--output', '-o',
        help='Output filename (default: readwise_export.json)'
    )
    parser.add_argument(
        '--limit', '-l',
        type=int,
        help='Maximum number of highlights to export'
    )
    parser.add_argument(
        '--updated-after', '-u',
        help='Only export highlights updated after this date (YYYY-MM-DD or ISO datetime)'
    )
    parser.add_argument(
        '--page-size', '-p',
        type=int,
        default=100,
        help='Number of highlights to fetch per API request (default: 100, max: 1000)'
    )
    parser.add_argument(
        '--no-books',
        action='store_true',
        help='Skip fetching additional book/source details (faster but less metadata)'
    )
    
    args = parser.parse_args()
    
    success = export_readwise(
        output=args.output,
        limit=args.limit,
        updated_after=args.updated_after,
        page_size=args.page_size,
        include_books=not args.no_books,
    )
    
    sys.exit(0 if success else 1)


if __name__ == '__main__':
    main()
