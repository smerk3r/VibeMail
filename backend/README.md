# VibeMail API

Python/FastAPI service starter. Run with:

```bash
python -m venv .venv
# Activate the virtual environment, then:
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

The current API exposes health and capability endpoints only. It does not send, receive, or store email yet. Provider OAuth, encrypted token storage, mailbox synchronization, and delivery infrastructure must be implemented and configured before real mail is enabled.
