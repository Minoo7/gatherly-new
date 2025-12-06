# YouTube Import Tool

This tool exports your YouTube "Watch Later" playlist (or other playlists) to a JSON format compatible with Gatherly.

## Setup

1.  **Install Python 3** if you haven't already.
2.  **Create a virtual environment**:
    ```bash
    python -m venv venv
    source venv/bin/activate  # On Windows: venv\Scripts\activate
    ```
3.  **Install dependencies**:
    ```bash
    pip install -r requirements.txt
    ```

## Google Cloud Setup (OAuth)

To access your private playlists (like Watch Later), you need to create a project in Google Cloud Console.

1.  Go to [Google Cloud Console](https://console.cloud.google.com/).
2.  Create a new project.
3.  Enable the **YouTube Data API v3**.
4.  Go to **Credentials** -> **Create Credentials** -> **OAuth client ID**.
5.  Select **Desktop app**.
6.  Download the JSON file and rename it to `credentials.json`.
7.  Place `credentials.json` in this folder (`import-tools/youtube/`).

## Usage

Run the script:

```bash
python export.py
```

On the first run, it will open a browser window asking you to log in to your Google account and authorize the app.

After authorization, it will create a `youtube_export.json` file containing your videos.

## Importing to Gatherly

You can import the generated JSON file into Gatherly using the API or CLI (if available).

```bash
# Example API call
curl -X POST http://localhost:3000/api/import \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_API_TOKEN" \
  -d @youtube_export.json
```
