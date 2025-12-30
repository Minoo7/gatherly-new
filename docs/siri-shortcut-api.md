# Siri Shortcut API

This document describes how to send content to Gatherly from iOS Siri Shortcuts.

## Endpoint

```
POST /api/content
```

## Authentication

Add a header with your secret API key:

| Header | Value |
|--------|-------|
| `X-Shortcut-Key` | Your `SHORTCUT_API_KEY` value |

**Setup:**
1. Generate a random string (e.g., `openssl rand -base64 32`)
2. Add it to your environment: `SHORTCUT_API_KEY=your-random-string`
3. Use the same value in your iOS Shortcut

## Request Format

**Content-Type:** `multipart/form-data` (handled automatically by iOS Shortcuts when using Form body)

### Form Fields

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `content` | Text | No* | URL, text, note, or idea to save |
| `file` | File | No* | Image, audio, or other file to upload |
| `typeHint` | Text | No | Hint for content type (see below) |
| `platformSource` | Text | No | Set to `siri-shortcut` to track origin |

*At least one of `content` or `file` is required.

### Type Hints

Optional values for `typeHint` to help categorization:

- `link` - URL/article
- `video` - Video link (YouTube, etc.)
- `idea` - Project idea
- `task` - Task/todo item
- `recipe` - Recipe
- `note` - General note
- `article` - Article text

If omitted, the type is auto-detected from the content.

## Response

**Success (200):**
```json
{
  "success": true,
  "id": "uuid-of-created-item",
  "status": "pending",
  "message": "Content added! Processing in background..."
}
```

**Error (400):**
```json
{
  "error": "Content or file required"
}
```

**Error (401):**
```json
{
  "error": "Invalid API key"
}
```

## Example cURL Request

### Sending a URL:
```bash
curl -X POST https://your-domain.com/api/content \
  -H "X-Shortcut-Key: your-api-key" \
  -F "content=https://example.com/article" \
  -F "typeHint=link" \
  -F "platformSource=siri-shortcut"
```

### Sending a text note:
```bash
curl -X POST https://your-domain.com/api/content \
  -H "X-Shortcut-Key: your-api-key" \
  -F "content=Remember to check out that new restaurant" \
  -F "typeHint=note" \
  -F "platformSource=siri-shortcut"
```

### Sending an image:
```bash
curl -X POST https://your-domain.com/api/content \
  -H "X-Shortcut-Key: your-api-key" \
  -F "file=@/path/to/image.jpg" \
  -F "platformSource=siri-shortcut"
```

---

# iOS Shortcut Setup

## Shortcut A: "Save to Gatherly" (Share Sheet)

This shortcut appears in the iOS Share Sheet for URLs, text, images, and files.

### Steps to Create:

1. **Open the Shortcuts app** on your iPhone/iPad
2. **Create a new Shortcut** (tap + button)
3. **Configure Share Sheet input:**
   - Tap the shortcut name at the top → "Details"
   - Enable "Show in Share Sheet"
   - Select input types: URLs, Text, Images, Files
4. **Add actions:**

#### Action 1: Get Shortcut Input
- Search for "Shortcut Input" and add it
- This receives the shared item

#### Action 2: Set Variable
- Set variable `SharedItem` to `Shortcut Input`

#### Action 3: Get Contents of URL
- URL: `https://your-domain.com/api/content`
- Method: `POST`
- Headers:
  - Key: `X-Shortcut-Key`
  - Value: `your-api-key-here`
- Request Body: `Form`
- Add fields:
  - Key: `content`, Value: `SharedItem` (for URLs/text)
  - Key: `platformSource`, Value: `siri-shortcut`
  
**For image support:** Use an "If" block to detect if input is an image, then use `file` field instead of `content`.

#### Action 4: Show Notification (Optional)
- Title: "Saved to Gatherly"
- Body: Get `message` from the JSON response

### Simplified Version (Text/URLs Only):

```
┌─────────────────────────────────────────┐
│ Receive Shortcut Input from Share Sheet │
├─────────────────────────────────────────┤
│ Get Contents of URL                     │
│   URL: https://your-domain.com/api/content │
│   Method: POST                          │
│   Headers: X-Shortcut-Key: [your-key]   │
│   Body: Form                            │
│     content: [Shortcut Input]           │
│     platformSource: siri-shortcut       │
├─────────────────────────────────────────┤
│ Show Notification                       │
│   "Saved to Gatherly!"                  │
└─────────────────────────────────────────┘
```

---

## Shortcut B: "Quick Note to Gatherly" (Voice/Dictation)

This shortcut lets you dictate a note to Siri and save it.

### Siri Trigger:
Say "Hey Siri, add note to Gatherly" (or your custom phrase)

### Steps to Create:

1. **Create a new Shortcut**
2. **Name it** "Add Note to Gatherly" (this becomes the Siri phrase)
3. **Add actions:**

#### Action 1: Dictate Text
- Search for "Dictate Text" and add it
- This captures your spoken note

#### Action 2: Get Contents of URL
- URL: `https://your-domain.com/api/content`
- Method: `POST`
- Headers:
  - Key: `X-Shortcut-Key`
  - Value: `your-api-key-here`
- Request Body: `Form`
- Add fields:
  - Key: `content`, Value: `Dictated Text`
  - Key: `typeHint`, Value: `note`
  - Key: `platformSource`, Value: `siri-shortcut`

#### Action 3: Show Result or Speak Text (Optional)
- Show "Note saved!" or have Siri speak confirmation

### Visual Layout:

```
┌─────────────────────────────────────────┐
│ Dictate Text                            │
├─────────────────────────────────────────┤
│ Get Contents of URL                     │
│   URL: https://your-domain.com/api/content │
│   Method: POST                          │
│   Headers: X-Shortcut-Key: [your-key]   │
│   Body: Form                            │
│     content: [Dictated Text]            │
│     typeHint: note                      │
│     platformSource: siri-shortcut       │
├─────────────────────────────────────────┤
│ Show Result: "Note saved to Gatherly!"  │
└─────────────────────────────────────────┘
```

---

## Shortcut C: "Save Image to Gatherly" (Share Sheet)

For specifically handling images from the share sheet.

### Steps:

1. **Create a new Shortcut**
2. **Configure Share Sheet input** for Images only
3. **Add actions:**

#### Action 1: Get Shortcut Input

#### Action 2: Get Contents of URL
- URL: `https://your-domain.com/api/content`
- Method: `POST`
- Headers:
  - Key: `X-Shortcut-Key`
  - Value: `your-api-key-here`
- Request Body: `Form`
- Add fields:
  - Key: `file`, Value: `Shortcut Input`
  - Key: `typeHint`, Value: `image`
  - Key: `platformSource`, Value: `siri-shortcut`

#### Action 3: Show Notification
- "Image saved to Gatherly!"

---

## Testing Locally

To test before deploying:

1. **Run your local dev server:**
   ```bash
   npm run dev
   ```

2. **Expose it publicly** using ngrok or Tailscale:
   ```bash
   ngrok http 3000
   ```

3. **Use the ngrok URL** in your Shortcut temporarily (e.g., `https://abc123.ngrok.io/api/content`)

4. **Test with:**
   - Share a URL from Safari
   - Share an image from Photos
   - Use the dictation shortcut

5. **After testing**, update the Shortcut URL to your production domain.

---

## Troubleshooting

### "Invalid API key" error
- Verify `SHORTCUT_API_KEY` is set in your environment
- Ensure the key in your Shortcut matches exactly (no extra spaces)

### "Content or file required" error
- Make sure you're passing either `content` or `file` field
- Check that the Shortcut Input is being passed correctly

### Request times out
- Your server may be unreachable from the internet
- Check firewall/network settings
- Verify the URL is correct

### Image not uploading
- Ensure you're using the `file` field (not `content`) for images
- Check that the image isn't too large for your server limits

### Clipboard content not working / RTF errors
iOS clipboard often stores content in Rich Text Format (RTF) instead of plain text. The API automatically tries to extract URLs and text from RTF, but for best results:

**Recommended Shortcut approach for clipboard URLs:**
1. Use **"Get Clipboard"** action
2. Add **"Get URLs from Input"** action (this extracts plain URLs)
3. Pass the result to the API

**For plain text from clipboard:**
1. Use **"Get Clipboard"** action
2. Add **"Get Text from Input"** action (converts to plain text)
3. Pass the result to the API

**Alternative - Use Share Sheet instead of Clipboard:**
Instead of copying to clipboard and using a separate shortcut, use the Share Sheet shortcut directly from Safari/apps. The Share Sheet provides clean input without RTF formatting.

