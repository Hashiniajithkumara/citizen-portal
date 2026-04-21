import os
import json
from flask import Flask, jsonify, render_template, request, session, redirect, send_file
from flask_cors import CORS
from pymongo import MongoClient
from datetime import datetime
from io import StringIO
import csv
from dotenv import load_dotenv
import bcrypt
import pathlib
import numpy as np
from sentence_transformers import SentenceTransformer

# FAISS optional
try:
    import faiss
    FAISS_AVAILABLE = True
except:
    FAISS_AVAILABLE = False

load_dotenv()

app = Flask(__name__, static_folder="static", template_folder="templates")
app.secret_key = os.getenv("FLASK_SECRET", "dev-secret")
CORS(app)

# DB
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/")
client = MongoClient(MONGO_URI)
db = client["citizen_portal"]

services_col = db["services"]
categories_col = db["categories"]
officers_col = db["officers"]
ads_col = db["ads"]
eng_col = db["engagements"]
users_col = db["users"]
admins_col = db["admins"]

# Model
EMBED_MODEL = None
INDEX_PATH = pathlib.Path("./data/faiss.index")
META_PATH = pathlib.Path("./data/meta.json")


def get_model():
    global EMBED_MODEL
    if EMBED_MODEL is None:
        EMBED_MODEL = SentenceTransformer(
            "sentence-transformers/all-MiniLM-L6-v2"
        )
    return EMBED_MODEL


# ---------------- HOME ----------------
@app.route("/")
def home():
    return render_template("index.html")


@app.route("/admin")
def admin():
    if not session.get("admin_logged_in"):
        return redirect("/admin/login")
    return render_template("admin.html")


# ---------------- SERVICES ----------------
@app.route("/api/services")
def get_services():
    return jsonify(list(services_col.find({}, {"_id": 0})))


@app.route("/api/categories")
def get_categories():
    return jsonify(list(categories_col.find({}, {"_id": 0})))


@app.route("/api/service/<sid>")
def get_service(sid):
    return jsonify(services_col.find_one({"id": sid}, {"_id": 0}) or {})


# ---------------- ADS ----------------
@app.route("/api/ads")
def get_ads():
    return jsonify(list(ads_col.find({}, {"_id": 0})))


# ---------------- ENGAGEMENT ----------------
@app.route("/api/engagement", methods=["POST"])
def engagement():
    data = request.json or {}
    data["timestamp"] = datetime.utcnow()
    eng_col.insert_one(data)
    return jsonify({"status": "ok"})


# ---------------- PROFILE ----------------
@app.route("/api/profile/step", methods=["POST"])
def profile_step():
    data = request.json or {}
    pid = data.get("profile_id")
    email = data.get("email")
    step = data.get("step")
    info = data.get("data", {})

    if pid:
        users_col.update_one({"_id": pid}, {"$set": {step: info}}, upsert=True)
        return jsonify({"profile_id": pid})

    if email:
        res = users_col.find_one_and_update(
            {"email": email},
            {"$set": {step: info}},
            upsert=True,
            return_document=True
        )
        return jsonify({"profile_id": str(res["_id"])})

    new_id = users_col.insert_one({step: info}).inserted_id
    return jsonify({"profile_id": str(new_id)})


# ---------------- AUTOSUGGEST ----------------
@app.route("/api/search/autosuggest")
def autosuggest():
    q = request.args.get("q", "")
    if not q:
        return jsonify([])

    regex = {"$regex": q, "$options": "i"}

    results = services_col.find(
        {
            "$or": [
                {"name.en": regex},
                {"subservices.name.en": regex}
            ]
        },
        {"_id": 0}
    ).limit(10)

    return jsonify(list(results))


# ---------------- AI SEARCH ----------------
def search(query):
    model = get_model()
    qv = model.encode([query])[0]

    if not META_PATH.exists():
        return []

    meta = json.load(open(META_PATH, "r", encoding="utf-8"))

    if FAISS_AVAILABLE and INDEX_PATH.exists():
        index = faiss.read_index(str(INDEX_PATH))
        D, I = index.search(np.array([qv]).astype("float32"), 5)
        return [meta[i] for i in I[0] if i < len(meta)]

    return meta[:5]


@app.route("/api/ai/search", methods=["POST"])
def ai_search():
    q = (request.json or {}).get("query", "")
    hits = search(q)

    answer = "\n\n".join([h.get("content", "") for h in hits])

    return jsonify({"answer": answer, "hits": len(hits)})


# ---------------- ADMIN LOGIN ----------------
@app.route("/admin/login", methods=["GET", "POST"])
def login():
    if request.method == "GET":
        return render_template("admin.html")

    u = request.form.get("username")
    p = request.form.get("password", "")

    admin = admins_col.find_one({"username": u})

    if admin:
        try:
            if bcrypt.checkpw(p.encode(), admin["password"]):
                session["admin_logged_in"] = True
                return redirect("/admin")
        except:
            pass

    return "Invalid login", 401


# ---------------- INIT ADMIN ----------------
if __name__ == "__main__":
    if admins_col.count_documents({}) == 0:
        pwd = bcrypt.hashpw("admin123".encode(), bcrypt.gensalt())
        admins_col.insert_one({"username": "admin", "password": pwd})

    app.run(debug=True)