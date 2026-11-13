#!/usr/bin/env python3
"""Trustwire One-Click Application Runner."""
import os
import sys
import webbrowser
import threading
import time
import uvicorn

def open_browser():
    time.sleep(1.2)
    webbrowser.open("http://127.0.0.1:8765")

def main():
    print("=" * 50)
    print("   TRUSTWIRE - DEEPFAKE & SCAM DEFENSE SHIELD")
    print("=" * 50)
    print("[*] Server starting on http://127.0.0.1:8765")
    print("[*] Local-only sandbox: Zero cloud telemetry")
    
    # Open browser automatically in a background daemon thread
    threading.Thread(target=open_browser, daemon=True).start()

    # Launch FastAPI application with factory loader
    uvicorn.run(
        "backend.app:create_app",
        factory=True,
        host="127.0.0.1",
        port=8765,
        reload=False,
    )

if __name__ == "__main__":
    main()
