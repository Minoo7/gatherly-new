import { JSDOM } from 'jsdom';

export async function scrapeWebPage(url: string) {
    try {
        const response = await fetch(url);
        const html = await response.text();
        const dom = new JSDOM(html);
        const doc = dom.window.document;

        const title = doc.querySelector('title')?.textContent ||
            doc.querySelector('meta[property="og:title"]')?.getAttribute('content') ||
            'Untitled';

        const description = doc.querySelector('meta[name="description"]')?.getAttribute('content') ||
            doc.querySelector('meta[property="og:description"]')?.getAttribute('content') ||
            '';

        // Basic content extraction (very simple for now)
        const paragraphs = Array.from(doc.querySelectorAll('p')).map(p => p.textContent).join('\n\n');
        const rawContent = paragraphs.substring(0, 10000); // Limit content length

        const thumbnailUrl = doc.querySelector('meta[property="og:image"]')?.getAttribute('content') || null;

        return {
            title: title.trim(),
            summary: description.trim(),
            rawContent: rawContent.trim(),
            url,
            thumbnailUrl,
            metadata: {},
        };
    } catch (error) {
        console.error('Error scraping web page:', error);
        return {
            title: url,
            summary: 'Failed to scrape content',
            rawContent: '',
            url,
            thumbnailUrl: null,
            metadata: { error: 'Scraping failed' },
        };
    }
}
