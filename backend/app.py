import os
import re
import sqlite3
import secrets
import hashlib
import hmac
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

DATA_DIR = Path(os.getenv("VIBEMAIL_DATA_DIR", Path(__file__).parent / "data"))
DATA_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = Path(os.getenv("VIBEMAIL_DB_PATH", DATA_DIR / "vibemail.sqlite3"))
app = FastAPI(title="VibeMail Account API", version="0.4.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("VIBEMAIL_CORS_ORIGINS", "*").split(","),
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["*"],
)

def db():
    con = sqlite3.connect(DB_PATH, timeout=20)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA journal_mode=WAL")
    return con

def init_db():
    with db() as con:
        con.execute("""CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            first_name TEXT NOT NULL,
            last_name TEXT NOT NULL DEFAULT '',
            birth_month INTEGER NOT NULL,
            birth_year INTEGER NOT NULL,
            nickname TEXT NOT NULL UNIQUE COLLATE NOCASE,
            email TEXT NOT NULL UNIQUE COLLATE NOCASE,
            password_hash TEXT NOT NULL,
            salt TEXT NOT NULL,
            avatar TEXT NOT NULL DEFAULT '',
            role TEXT NOT NULL DEFAULT 'user',
            owner_device TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        )""")
        con.execute("""CREATE TABLE IF NOT EXISTS sessions (
            token_hash TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            device_id TEXT NOT NULL,
            created_at TEXT NOT NULL
        )""")
        con.execute("CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)")

init_db()

class RegisterBody(BaseModel):
    first_name: str = Field(min_length=1, max_length=50)
    last_name: str = Field(default="", max_length=50)
    birth_month: int = Field(ge=1, le=12)
    birth_year: int = Field(ge=1900, le=2100)
    nickname: str = Field(min_length=3, max_length=24)
    email_local: str = Field(min_length=3, max_length=32)
    password: str = Field(min_length=8, max_length=128)
    device_id: str = Field(min_length=8, max_length=128)
    owner_setup_key: str = Field(default="", max_length=128)

class LoginBody(BaseModel):
    email: str
    password: str
    device_id: str = Field(min_length=8, max_length=128)

class ProfileBody(BaseModel):
    nickname: Optional[str] = Field(default=None, min_length=3, max_length=24)
    avatar: Optional[str] = Field(default=None, max_length=500000)

def password_digest(password: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 310000).hex()

def token_digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()

def issue_session(con, user_id: int, device_id: str):
    token = secrets.token_urlsafe(40)
    con.execute("INSERT INTO sessions(token_hash,user_id,device_id,created_at) VALUES(?,?,?,?)",
                (token_digest(token), user_id, device_id, datetime.now(timezone.utc).isoformat()))
    return token

def public_user(row):
    return {
        "id": row["id"], "first_name": row["first_name"], "last_name": row["last_name"],
        "birth_month": row["birth_month"], "birth_year": row["birth_year"],
        "nickname": row["nickname"], "email": row["email"], "avatar": row["avatar"],
        "role": row["role"], "created_at": row["created_at"]
    }

def current_user(authorization: Optional[str]):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Please sign in")
    token = authorization[7:].strip()
    with db() as con:
        row = con.execute("""SELECT u.*, s.device_id AS session_device
            FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=?""",
            (token_digest(token),)).fetchone()
    if not row:
        raise HTTPException(401, "Session expired")
    if row["role"] == "owner" and row["owner_device"] != row["session_device"]:
        raise HTTPException(403, "Owner account is active on another device")
    return row

@app.get("/health")
def health():
    return {"ok": True, "service": "VibeMail Account API", "version": "0.4.0"}

@app.get("/auth/check-email")
def check_email(local: str):
    local = local.strip().lower()
    if not re.fullmatch(r"[a-z0-9._-]{3,32}", local):
        raise HTTPException(400, "Use 3–32 Latin letters, numbers, dots, _ or -")
    address = "owner@vibe.dev" if local == "owner" else f"{local}@vibe.new"
    with db() as con:
        exists = con.execute("SELECT 1 FROM users WHERE email=? COLLATE NOCASE", (address,)).fetchone()
    if local == "owner":
        with db() as con:
            owner = con.execute("SELECT 1 FROM users WHERE role='owner'").fetchone()
        if owner:
            return {"available": False, "email": address, "message": "This owner address is already reserved"}
    return {"available": not bool(exists), "email": address,
            "message": "Address is available" if not exists else "This email address is already taken"}

@app.post("/auth/register")
def register(body: RegisterBody):
    first = body.first_name.strip()
    last = body.last_name.strip()
    nickname = body.nickname.strip()
    local = body.email_local.strip().lower()
    if not first or not re.fullmatch(r"[a-zA-Z0-9_.-]{3,24}", nickname):
        raise HTTPException(400, "Check your name and nickname")
    if not re.fullmatch(r"[a-z0-9._-]{3,32}", local):
        raise HTTPException(400, "Invalid email name")
    if body.birth_year > datetime.now().year or body.birth_year < 1900:
        raise HTTPException(400, "Invalid birth year")
    owner = local == "owner"
    email = "owner@vibe.dev" if owner else f"{local}@vibe.new"
    if owner:
        setup_key = os.getenv("VIBEMAIL_OWNER_SETUP_KEY", "")
        if not setup_key or not hmac.compare_digest(body.owner_setup_key, setup_key):
            raise HTTPException(403, "Owner setup key is missing or incorrect")
    salt = secrets.token_bytes(16).hex()
    digest = password_digest(body.password, salt)
    now = datetime.now(timezone.utc).isoformat()
    with db() as con:
        if owner and con.execute("SELECT 1 FROM users WHERE role='owner'").fetchone():
            raise HTTPException(409, "Owner account already exists")
        if con.execute("SELECT 1 FROM users WHERE email=? COLLATE NOCASE", (email,)).fetchone():
            raise HTTPException(409, "This email address is already taken")
        if con.execute("SELECT 1 FROM users WHERE nickname=? COLLATE NOCASE", (nickname,)).fetchone():
            raise HTTPException(409, "This nickname is already taken")
        cur = con.execute("""INSERT INTO users(first_name,last_name,birth_month,birth_year,nickname,email,
            password_hash,salt,role,owner_device,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)""",
            (first,last,body.birth_month,body.birth_year,nickname,email,digest,salt,
             "owner" if owner else "user",body.device_id if owner else "",now))
        user_id = cur.lastrowid
        token = issue_session(con, user_id, body.device_id)
        row = con.execute("SELECT * FROM users WHERE id=?", (user_id,)).fetchone()
    return {"token": token, "user": public_user(row)}

@app.post("/auth/login")
def login(body: LoginBody):
    with db() as con:
        row = con.execute("SELECT * FROM users WHERE email=? COLLATE NOCASE", (body.email.strip(),)).fetchone()
        if not row or not hmac.compare_digest(password_digest(body.password, row["salt"]), row["password_hash"]):
            raise HTTPException(401, "Email or password is incorrect")
        if row["role"] == "owner" and row["owner_device"] != body.device_id:
            raise HTTPException(409, "Owner account is locked to its first device")
        token = issue_session(con, row["id"], body.device_id)
    return {"token": token, "user": public_user(row)}

@app.get("/me")
def me(authorization: Optional[str] = Header(default=None)):
    row = current_user(authorization)
    return {"user": public_user(row)}

@app.patch("/profile")
def update_profile(body: ProfileBody, authorization: Optional[str] = Header(default=None)):
    row = current_user(authorization)
    changes, values = [], []
    if body.nickname is not None:
        nickname = body.nickname.strip()
        if not re.fullmatch(r"[a-zA-Z0-9_.-]{3,24}", nickname):
            raise HTTPException(400, "Invalid nickname")
        changes.append("nickname=?"); values.append(nickname)
    if body.avatar is not None:
        changes.append("avatar=?"); values.append(body.avatar)
    if changes:
        values.append(row["id"])
        try:
            with db() as con:
                con.execute(f"UPDATE users SET {','.join(changes)} WHERE id=?", values)
                updated = con.execute("SELECT * FROM users WHERE id=?", (row["id"],)).fetchone()
        except sqlite3.IntegrityError:
            raise HTTPException(409, "This nickname is already taken")
    else:
        updated = row
    return {"user": public_user(updated)}

@app.get("/admin/accounts")
def admin_accounts(authorization: Optional[str] = Header(default=None)):
    row = current_user(authorization)
    if row["role"] != "owner":
        raise HTTPException(403, "Owner access required")
    with db() as con:
        users = con.execute("SELECT id,nickname,email,role,created_at FROM users ORDER BY id DESC").fetchall()
    return {"accounts": [dict(x) for x in users]}
