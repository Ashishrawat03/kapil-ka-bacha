# main.py — SignSpeak Production Backend
import asyncio
import json
import numpy as np
import tensorflow as tf
import keras
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from collections import deque
from concurrent.futures import ThreadPoolExecutor
import uvicorn
import os
import logging

# ── Logging Configuration ─────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[
        logging.StreamHandler(),
        logging.FileHandler("server.log")
    ]
)
logger = logging.getLogger("SignSpeak")

# ── App ───────────────────────────────────────────────────────────
app = FastAPI(title="SignSpeak Backend", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(BASE_DIR)

# Actual paths to the models
ABC_MODEL_DIR = os.path.join(ROOT_DIR, 'abcmodelAshish', 'ABCD_MODEL')
WORD_MODEL_DIR = os.path.join(ROOT_DIR, 'wordmodelAshish', 'WORD_MODEL')

# ── Global State ──────────────────────────────────────────────────
abc_model    = None
abc_classes  = None
abc_ready    = False

word_model   = None
word_classes = None
word_ready   = False

executor     = ThreadPoolExecutor(max_workers=2)

# ══════════════════════════════════════════════════════════════════
# NORMALIZATION
# ══════════════════════════════════════════════════════════════════

def normalize_abc(landmarks: list) -> np.ndarray:
    """
    ABC — per sample normalization
    Same as training: X = X / max(abs(X))
    Input : [63 floats] raw from MediaPipe
    Output: (1, 63) normalized
    """
    lm      = np.array(landmarks, dtype=np.float32)  # (63,)
    max_val = np.max(np.abs(lm))
    if max_val > 0:
        lm = lm / max_val
    return lm.reshape(1, 63)


def normalize_word_sequence(buffer: list) -> np.ndarray:
    """
    Word — per hand per frame normalization
    Input : list of 30 frames, each frame = [126 floats]
    Output: (1, 30, 126) normalized
    """
    seq    = np.array(buffer, dtype=np.float32)  # (30, 126)
    result = np.zeros_like(seq)

    for i, frame in enumerate(seq):
        left  = frame[:63].reshape(21, 3)
        right = frame[63:].reshape(21, 3)

        # Normalize left hand independently
        if np.any(left != 0):
            max_val = np.max(np.abs(left))
            if max_val > 0:
                left = left / max_val

        # Normalize right hand independently
        if np.any(right != 0):
            max_val = np.max(np.abs(right))
            if max_val > 0:
                right = right / max_val

        result[i] = np.concatenate([left.flatten(), right.flatten()])

    return result.reshape(1, 30, 126)

# ══════════════════════════════════════════════════════════════════
# PREDICTION FUNCTIONS (run in thread — TF is blocking)
# ══════════════════════════════════════════════════════════════════

def predict_abc(landmarks: list) -> dict:
    try:
        lm             = normalize_abc(landmarks)
        pred           = abc_model.predict(lm, verbose=0)
        confidence     = float(np.max(pred))
        class_idx      = int(np.argmax(pred))
        letter         = str(abc_classes[class_idx])
        return {
            "mode"      : "abc",
            "letter"    : letter,
            "confidence": round(confidence, 4),
            "class_idx" : class_idx
        }
    except Exception as e:
        return {"error": str(e)}


def predict_word(buffer: list) -> dict:
    try:
        seq            = normalize_word_sequence(buffer)
        pred           = word_model.predict(seq, verbose=0)
        confidence     = float(np.max(pred))
        class_idx      = int(np.argmax(pred))
        word           = str(word_classes[class_idx])
        return {
            "mode"      : "word",
            "word"      : word,
            "confidence": round(confidence, 4),
            "class_idx" : class_idx
        }
    except Exception as e:
        return {"error": str(e)}

# ══════════════════════════════════════════════════════════════════
# STARTUP — Load Models
# ══════════════════════════════════════════════════════════════════

@app.on_event("startup")
async def load_models():
    global abc_model, abc_classes, abc_ready
    global word_model, word_classes, word_ready

    # ── Load ABC ──────────────────────────────────────────────────
    logger.info("⏳ Loading ABC model...")
    try:
        abc_model = tf.keras.Sequential([
            tf.keras.layers.Input(shape=(63,)),
            tf.keras.layers.Dense(256, activation='relu'),
            tf.keras.layers.BatchNormalization(),
            tf.keras.layers.Dropout(0.4),
            tf.keras.layers.Dense(128, activation='relu'),
            tf.keras.layers.BatchNormalization(),
            tf.keras.layers.Dropout(0.3),
            tf.keras.layers.Dense(64, activation='relu'),
            tf.keras.layers.Dropout(0.2),
            tf.keras.layers.Dense(29, activation='softmax')
        ])
        abc_model.load_weights(
            os.path.join(ABC_MODEL_DIR, 'model_weights_97.weights.h5')
        )
        abc_classes = np.load(
            os.path.join(ABC_MODEL_DIR, 'classes_97_last.npy'),
            allow_pickle=True
        )
        # Warmup
        abc_model.predict(np.zeros((1, 63)), verbose=0)
        abc_ready = True
        logger.info(f"✅ ABC ready — {len(abc_classes)} classes")

    except Exception as e:
        logger.error(f"❌ ABC failed: {e}", exc_info=True)

    # ── Load Word ─────────────────────────────────────────────────
    logger.info("⏳ Loading Word model...")
    try:
        keras.config.enable_unsafe_deserialization()
        with open(os.path.join(WORD_MODEL_DIR, 'model_architecture.json')) as f:
            word_model = tf.keras.models.model_from_json(f.read())
        word_model.load_weights(
            os.path.join(WORD_MODEL_DIR, 'model_weights.weights.h5')
        )
        word_classes = np.load(
            os.path.join(WORD_MODEL_DIR, 'word_classes.npy'),
            allow_pickle=True
        )
        # Warmup
        word_model.predict(np.zeros((1, 30, 126)), verbose=0)
        word_ready = True
        logger.info(f"✅ Word ready — {len(word_classes)} classes")

    except Exception as e:
        logger.error(f"❌ Word failed: {e}", exc_info=True)

# ══════════════════════════════════════════════════════════════════
# HTTP ENDPOINTS
# ══════════════════════════════════════════════════════════════════

@app.get("/")
def root():
    return {"app": "SignSpeak", "version": "1.0.0"}


@app.get("/health")
def health():
    """
    Frontend polls this on loading screen
    Jab dono ready ho tab frontend app dikhata hai
    """
    return {
        "status"      : "ok" if (abc_ready and word_ready) else "loading",
        "abc_ready"   : abc_ready,
        "word_ready"  : word_ready,
        "abc_classes" : int(len(abc_classes)) if abc_classes is not None else 0,
        "word_classes": int(len(word_classes)) if word_classes is not None else 0,
        "word_list"   : list(word_classes) if word_classes is not None else []
    }

# ══════════════════════════════════════════════════════════════════
# WEBSOCKET — ABC
# ══════════════════════════════════════════════════════════════════

@app.websocket("/ws/abc")
async def websocket_abc(ws: WebSocket):
    await ws.accept()

    # Ready signal → frontend loading state hatao
    await ws.send_text(json.dumps({
        "type" : "ready",
        "model": "abc"
    }))
    logger.info("🔌 ABC client connected")

    try:
        while True:
            raw  = await ws.receive_text()
            data = json.loads(raw)

            # ── Clear signal ──────────────────────────────────
            # Jab user hand hata le ya letter capture ho jaye
            # Frontend bhejta hai {"mode": "clear"}
            if data.get("mode") == "clear":
                await ws.send_text(json.dumps({
                    "mode"   : "abc",
                    "cleared": True
                }))
                continue

            # ── Validate ──────────────────────────────────────
            landmarks = data.get("landmarks", [])
            if len(landmarks) != 63:
                await ws.send_text(json.dumps({
                    "error": f"Expected 63 floats, got {len(landmarks)}"
                }))
                continue

            if not abc_ready:
                await ws.send_text(json.dumps({"error": "Model not ready"}))
                continue

            # ── Predict in thread (non-blocking) ─────────────
            loop   = asyncio.get_event_loop()
            result = await loop.run_in_executor(
                executor, predict_abc, landmarks
            )
            await ws.send_text(json.dumps(result))

    except WebSocketDisconnect:
        logger.info("🔌 ABC client disconnected")
    except Exception as e:
        logger.error(f"❌ ABC WS error: {e}", exc_info=True)

# ══════════════════════════════════════════════════════════════════
# WEBSOCKET — WORD
# ══════════════════════════════════════════════════════════════════

@app.websocket("/ws/word")
async def websocket_word(ws: WebSocket):
    await ws.accept()

    # Word ke liye sliding window buffer
    # maxlen=30 — purane frames automatically hatenge
    frame_buffer = deque(maxlen=30)

    await ws.send_text(json.dumps({
        "type"     : "ready",
        "model"    : "word",
        "word_list": list(word_classes) if word_classes is not None else []
    }))
    logger.info("🔌 Word client connected")

    try:
        while True:
            raw  = await ws.receive_text()
            data = json.loads(raw)

            # ── Clear signal ──────────────────────────────────
            # Jab user hand hata le — frontend {"mode":"clear"} bhejta hai
            # Buffer reset ho jata hai — next prediction fresh start
            if data.get("mode") == "clear":
                frame_buffer.clear()
                await ws.send_text(json.dumps({
                    "mode"   : "word",
                    "cleared": True
                }))
                continue

            # ── Validate ──────────────────────────────────────
            landmarks = data.get("landmarks", [])
            if len(landmarks) != 126:
                await ws.send_text(json.dumps({
                    "error": f"Expected 126 floats, got {len(landmarks)}"
                }))
                continue

            if not word_ready:
                await ws.send_text(json.dumps({"error": "Model not ready"}))
                continue

            # ── Add to buffer ─────────────────────────────────
            frame_buffer.append(landmarks)

            # Tell frontend how many frames collected
            # Frontend buffer progress bar dikhata hai
            await ws.send_text(json.dumps({
                "mode"       : "word",
                "collecting" : True,
                "buffer_size": len(frame_buffer),
                "needed"     : 30
            }))

            # ── Predict when buffer full ──────────────────────
            if len(frame_buffer) == 30:
                loop   = asyncio.get_event_loop()
                result = await loop.run_in_executor(
                    executor, predict_word, list(frame_buffer)
                )

                if "error" not in result:
                    # Ek word detect hua → buffer clear karo
                    # Frontend ko batao word mila
                    # Buffer clear → next word fresh start hoga
                    frame_buffer.clear()
                    await ws.send_text(json.dumps(result))

    except WebSocketDisconnect:
        logger.info("🔌 Word client disconnected")
    except Exception as e:
        logger.error(f"❌ Word WS error: {e}", exc_info=True)

# ══════════════════════════════════════════════════════════════════
# RUN
# ══════════════════════════════════════════════════════════════════

if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        # host="0.0.0.0",
        port=8000,
        reload=False,   # False — TF models reload handle nahi karte
        workers=1       # 1 — TF not fork safe
    )
