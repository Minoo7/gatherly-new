import os
import json
import requests
from datetime import datetime

def export_readwise():
    """
    Export Readwise highlights to Gatherly JSON format
    """
    token = os.environ.get('READWISE_TOKEN')
    if not token:
        print("Please set READWISE_TOKEN environment variable")
        return

    # TODO: Implement Readwise API call
    # response = requests.get(
    #     "https://readwise.io/api/v2/highlights/",
    #     headers={"Authorization": f"Token {token}"}
    # )
    
    print("Readwise export not yet implemented.")

if __name__ == '__main__':
    export_readwise()
