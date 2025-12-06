# Reddit Import Tool

This tool exports your saved Reddit posts and comments to a JSON format compatible with Gatherly.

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

## Reddit API Setup

You need to create a Reddit "app" to get API credentials.

1.  Go to [https://www.reddit.com/prefs/apps](https://www.reddit.com/prefs/apps).
2.  Click **create another app...** (or "create app").
3.  Fill in the details:
    *   **name**: `gatherly-import` (or anything you like)
    *   **type**: Select **script**.
    *   **redirect uri**: `http://localhost:8080` (not used, but required).
4.  Click **create app**.
5.  Note down the **client ID** (under the name) and **client secret**.

## Configuration

Create a file named `credentials.json` in this folder (`import-tools/reddit/`) with your Reddit details:

```json
{
  "client_id": "YOUR_CLIENT_ID",
  "client_secret": "YOUR_CLIENT_SECRET",
  "username": "YOUR_REDDIT_USERNAME",
  "password": "YOUR_REDDIT_PASSWORD"
}
```

## Usage

Run the script:

```bash
python export.py
```

It will fetch all your saved posts and comments and save them to `reddit_export.json`.
