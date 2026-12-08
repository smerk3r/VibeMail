from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="VibeMail API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "file://"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.get("/health")
def health():
    return {"status": "ok", "service": "vibemail-api"}


@app.get("/api/v1/capabilities")
def capabilities():
    return {
        "mail_delivery_configured": False,
        "providers": [],
        "message": "Configure OAuth and a mail provider before enabling real mail sync.",
    }
