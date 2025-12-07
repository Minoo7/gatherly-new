"""
Shared utilities for Gatherly import tools.

This module provides common functions and types to ensure all import tools
produce JSON that matches the `/api/import` endpoint's expected format.

Expected JSON structure (ImportData):
{
    "version": "1.0",
    "source": "youtube" | "reddit" | "readwise",
    "exportedAt": "2024-01-15T10:30:00+00:00",  # ISO-8601 UTC
    "items": [ImportItem, ...]
}

Expected ImportItem structure:
{
    "sourceId": "unique_platform_id",
    "url": "https://...",
    "title": "Item Title",
    "content": "Description or text",
    "type": "video" | "link" | "image" | "text",
    "timestamp": "2024-01-15T10:00:00+00:00",  # ISO-8601 UTC
    "thumbnailUrl": "https://..." or null,
    "metadata": { ... }  # Always an object, never null
}
"""

import json
from datetime import datetime, timezone
from typing import TypedDict, Literal, Any, Optional, List


# Type definitions matching the TypeScript interfaces in src/app/api/import/route.ts

class ImportItem(TypedDict):
    """A single item to import into Gatherly."""
    sourceId: str
    url: str
    title: str
    content: str
    type: Literal["video", "link", "image", "text"]
    timestamp: str  # ISO-8601 UTC
    thumbnailUrl: Optional[str]
    metadata: dict[str, Any]


class ImportData(TypedDict):
    """The top-level import data structure."""
    version: str
    source: Literal["youtube", "reddit", "readwise"]
    exportedAt: str  # ISO-8601 UTC
    items: List[ImportItem]


def normalize_timestamp(
    dt: Optional[datetime] = None,
    iso_string: Optional[str] = None,
    unix_timestamp: Optional[float] = None,
) -> str:
    """
    Convert various timestamp formats to ISO-8601 UTC string.
    
    Args:
        dt: A datetime object (will be converted to UTC if naive)
        iso_string: An ISO-8601 formatted string
        unix_timestamp: A Unix timestamp (seconds since epoch)
    
    Returns:
        ISO-8601 formatted string in UTC timezone
    
    Examples:
        >>> normalize_timestamp(unix_timestamp=1704067200)
        '2024-01-01T00:00:00+00:00'
        >>> normalize_timestamp(iso_string='2024-01-01T00:00:00Z')
        '2024-01-01T00:00:00+00:00'
    """
    if dt is not None:
        # If datetime is naive (no timezone), assume UTC
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        else:
            # Convert to UTC
            dt = dt.astimezone(timezone.utc)
        return dt.isoformat()
    
    if unix_timestamp is not None:
        dt = datetime.fromtimestamp(unix_timestamp, tz=timezone.utc)
        return dt.isoformat()
    
    if iso_string is not None:
        # Parse the ISO string and normalize to UTC
        # Handle various formats including 'Z' suffix
        iso_string = iso_string.replace('Z', '+00:00')
        try:
            dt = datetime.fromisoformat(iso_string)
            if dt.tzinfo is None:
                dt = dt.replace(tzinfo=timezone.utc)
            else:
                dt = dt.astimezone(timezone.utc)
            return dt.isoformat()
        except ValueError:
            # If parsing fails, return current time
            return datetime.now(timezone.utc).isoformat()
    
    # Default to current time
    return datetime.now(timezone.utc).isoformat()


def create_import_item(
    source_id: str,
    url: str,
    title: str,
    content: str,
    item_type: Literal["video", "link", "image", "text"],
    timestamp: str,
    thumbnail_url: Optional[str] = None,
    metadata: Optional[dict[str, Any]] = None,
) -> ImportItem:
    """
    Create a standardized ImportItem with all required fields.
    
    Ensures:
    - All string fields are non-null (empty string if not provided)
    - thumbnailUrl is either a valid URL string or null
    - metadata is always a dict (empty dict if not provided)
    
    Args:
        source_id: Unique identifier from the source platform
        url: URL to the content
        title: Title of the content
        content: Description or text content
        item_type: One of 'video', 'link', 'image', 'text'
        timestamp: ISO-8601 UTC timestamp string
        thumbnail_url: Optional URL to thumbnail image
        metadata: Optional dict of platform-specific metadata
    
    Returns:
        A standardized ImportItem dict
    """
    # Validate and normalize thumbnail URL
    normalized_thumbnail: Optional[str] = None
    if thumbnail_url and isinstance(thumbnail_url, str) and thumbnail_url.startswith('http'):
        normalized_thumbnail = thumbnail_url
    
    return ImportItem(
        sourceId=str(source_id) if source_id else "",
        url=url or "",
        title=title or "Untitled",
        content=content or "",
        type=item_type,
        timestamp=timestamp,
        thumbnailUrl=normalized_thumbnail,
        metadata=metadata if metadata is not None else {},
    )


def create_import_data(
    source: Literal["youtube", "reddit", "readwise"],
    items: List[ImportItem],
) -> ImportData:
    """
    Create the top-level ImportData structure.
    
    Args:
        source: The source platform identifier
        items: List of ImportItem dicts
    
    Returns:
        A standardized ImportData dict ready to be serialized to JSON
    """
    return ImportData(
        version="1.0",
        source=source,
        exportedAt=datetime.now(timezone.utc).isoformat(),
        items=items,
    )


def write_export_file(
    data: ImportData,
    filename: str,
    indent: int = 2,
) -> None:
    """
    Write the ImportData to a JSON file.
    
    Args:
        data: The ImportData dict to write
        filename: Output filename
        indent: JSON indentation (default 2)
    """
    with open(filename, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=indent, ensure_ascii=False)
    
    print(f"Exported {len(data['items'])} items to {filename}")
