export type ContentType = 'link' | 'video' | 'image' | 'audio' | 'text' | 'task' | 'idea' | 'recipe' | 'article';

export function detectContentType(
    content: string | null | undefined,
    file: File | null,
    hint?: string | null
): ContentType {
    // File upload takes precedence
    if (file) {
        if (file.type.startsWith('image/')) return 'image';
        if (file.type.startsWith('audio/')) return 'audio';
    }

    // Ensure content is a string
    const contentStr = typeof content === 'string' ? content.trim() : '';

    // Check if it's a URL
    const urlRegex = /^https?:\/\//i;
    if (contentStr && urlRegex.test(contentStr)) {
        try {
            const url = new URL(contentStr);

            // YouTube
            if (url.hostname.includes('youtube.com') || url.hostname.includes('youtu.be')) {
                return 'video';
            }

            // Twitter/X
            if (url.hostname.includes('twitter.com') || url.hostname.includes('x.com')) {
                return 'link';
            }

            // Instagram
            if (url.hostname.includes('instagram.com')) {
                return 'link';
            }

            // Reddit
            if (url.hostname.includes('reddit.com')) {
                return 'link';
            }

            // Image extensions
            if (/\.(jpg|jpeg|png|gif|webp)$/i.test(url.pathname)) {
                return 'image';
            }

            // Default to link
            return 'link';
        } catch (e) {
            // Invalid URL, treat as text
        }
    }

    // Check if it's base64 data
    if (contentStr.startsWith('data:image/')) return 'image';
    if (contentStr.startsWith('data:audio/')) return 'audio';

    // Use hint if provided
    if (hint) {
        const hintMap: Record<string, ContentType> = {
            'idea': 'idea',
            'task': 'task',
            'note': 'text',
            'recipe': 'recipe',
            'article': 'article',
            'video': 'video',
            'link': 'link',
        };
        if (hintMap[hint]) return hintMap[hint];
    }

    // Default to text
    return 'text';
}
