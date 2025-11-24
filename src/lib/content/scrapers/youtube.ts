export async function extractYouTubeData(url: string) {
    try {
        // Extract video ID
        let videoId = '';
        const urlObj = new URL(url);
        if (urlObj.hostname.includes('youtube.com')) {
            videoId = urlObj.searchParams.get('v') || '';
        } else if (urlObj.hostname.includes('youtu.be')) {
            videoId = urlObj.pathname.slice(1);
        }

        if (!videoId) {
            throw new Error('Invalid YouTube URL');
        }

        // For MVP, we'll use oEmbed which is free and doesn't require API key for basic info
        const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
        const response = await fetch(oembedUrl);

        if (!response.ok) {
            // Fallback if oEmbed fails (e.g. private video)
            return {
                title: 'YouTube Video',
                summary: `Video ID: ${videoId}`,
                rawContent: url,
                url,
                thumbnailUrl: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
                metadata: { platform: 'youtube', videoId },
            };
        }

        const data = await response.json();

        return {
            title: data.title,
            summary: `Video by ${data.author_name}`,
            rawContent: url, // We can't get transcript without API/scraping
            url,
            thumbnailUrl: data.thumbnail_url,
            metadata: {
                platform: 'youtube',
                videoId,
                author: data.author_name,
                authorUrl: data.author_url
            },
        };
    } catch (error) {
        console.error('Error extracting YouTube data:', error);
        return {
            title: 'YouTube Video',
            summary: 'Failed to extract video data',
            rawContent: url,
            url,
            thumbnailUrl: null,
            metadata: { platform: 'youtube', error: 'Extraction failed' },
        };
    }
}
