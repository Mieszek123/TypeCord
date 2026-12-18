import os

import uvicorn

if __name__ == "__main__":
    # hosting platforms pick the port and pass it in $PORT
    # one worker only: open WebSockets live in this process's memory (app/realtime.py)
    uvicorn.run("app.app:app", host="0.0.0.0", port=int(os.environ.get("PORT", 8000)), log_level="info")