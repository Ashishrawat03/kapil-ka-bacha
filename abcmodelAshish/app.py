import cv2
import numpy as np
import tensorflow as tf
from collections import deque
from mediapipe.tasks import python
from mediapipe.tasks.python.vision import HandLandmarker, HandLandmarkerOptions, RunningMode
import mediapipe as mp
import os

# ── Load ABC Model ────────────────────────────────────────────────
print("⏳ Loading ABC model...")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

model = tf.keras.Sequential([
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

model.load_weights(os.path.join(BASE_DIR, 'ABCD_MODEL', 'model_weights_97.weights.h5'))
classes = np.load(os.path.join(BASE_DIR, 'ABCD_MODEL', 'classes_97_last.npy'), allow_pickle=True)

print(f"✅ Model loaded — {len(classes)} classes")
print(f"   Classes: {list(classes)}")

# ── MediaPipe Setup ───────────────────────────────────────────────
options = HandLandmarkerOptions(
    base_options=python.BaseOptions(
        model_asset_path=os.path.join(BASE_DIR, 'hand_landmarker.task')
    ),
    running_mode=RunningMode.VIDEO,
    num_hands=1,
    min_hand_detection_confidence=0.6,
    min_hand_presence_confidence=0.6,
    min_tracking_confidence=0.6
)
landmarker = HandLandmarker.create_from_options(options)

HAND_CONNECTIONS = [
    (0,1),(1,2),(2,3),(3,4),
    (0,5),(5,6),(6,7),(7,8),
    (0,9),(9,10),(10,11),(11,12),
    (0,13),(13,14),(14,15),(15,16),
    (0,17),(17,18),(18,19),(19,20),
    (5,9),(9,13),(13,17)
]

# ── Normalize — per sample (same as training) ─────────────────────
def normalize(lm: np.ndarray) -> np.ndarray:
    max_val = np.max(np.abs(lm))
    if max_val > 0:
        lm = lm / max_val
    return lm

# ── Buffers ───────────────────────────────────────────────────────
vote_buffer    = deque(maxlen=7)   # majority vote last 7 frames
frame_count    = 0
timestamp_ms   = 0
prediction     = ""
confidence_val = 0.0
no_hand_count  = 0

cap = cv2.VideoCapture(0)
print("✅ Camera started — press Q to quit")

while True:
    ret, frame = cap.read()
    if not ret:
        break

    frame        = cv2.flip(frame, 1)
    rgb          = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    mp_image     = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
    timestamp_ms += 33
    result       = landmarker.detect_for_video(mp_image, timestamp_ms)

    h, w, _    = frame.shape
    hand_found = False

    if result.hand_landmarks:
        hand_found    = True
        no_hand_count = 0

        for hand_lm in result.hand_landmarks:

            # ── Draw skeleton ─────────────────────────────────
            for connection in HAND_CONNECTIONS:
                x0 = int(hand_lm[connection[0]].x * w)
                y0 = int(hand_lm[connection[0]].y * h)
                x1 = int(hand_lm[connection[1]].x * w)
                y1 = int(hand_lm[connection[1]].y * h)
                cv2.line(frame, (x0, y0), (x1, y1), (0, 255, 0), 2)

            for point in hand_lm:
                cx, cy = int(point.x * w), int(point.y * h)
                cv2.circle(frame, (cx, cy), 4, (255, 0, 0), -1)

            # ── Extract 63 floats ─────────────────────────────
            lm = []
            for point in hand_lm:
                lm.extend([point.x, point.y, point.z])
            lm = np.array(lm)

            # ── Throttle every 3rd frame ──────────────────────
            frame_count += 1
            if frame_count % 3 == 0:
                lm_norm        = normalize(lm).reshape(1, 63)
                pred           = model.predict(lm_norm, verbose=0)
                confidence_val = float(np.max(pred))
                class_idx      = int(np.argmax(pred))
                letter         = str(classes[class_idx])

                if confidence_val >= 0.50:
                    vote_buffer.append(letter)

        # ── Majority vote ─────────────────────────────────────
        if vote_buffer:
            prediction = max(set(vote_buffer), key=vote_buffer.count)

    else:
        no_hand_count += 1
        if no_hand_count > 10:
            vote_buffer.clear()
            prediction     = ""
            confidence_val = 0.0

    # ── UI ────────────────────────────────────────────────────────
    # Top bar
    cv2.rectangle(frame, (0, 0), (w, 60), (0, 0, 0), -1)

    # Vote buffer progress
    buf_len   = len(vote_buffer)
    bar_width = int((buf_len / 7) * w)
    cv2.rectangle(frame, (0, 55), (bar_width, 60), (0, 255, 100), -1)

    # Frame count + hand status
    cv2.putText(frame, f'Frame: {frame_count}',
                (10, 20), cv2.FONT_HERSHEY_SIMPLEX,
                0.6, (255, 255, 255), 1)

    hand_status = f'Hand: {"YES" if hand_found else "NO"}'
    cv2.putText(frame, hand_status,
                (10, 42), cv2.FONT_HERSHEY_SIMPLEX,
                0.6, (0, 255, 0) if hand_found else (0, 0, 255), 1)

    # Prediction
    if prediction:
        cv2.putText(frame, prediction.upper(),
                    (30, 140), cv2.FONT_HERSHEY_SIMPLEX,
                    4, (0, 255, 0), 5)
        cv2.putText(frame, f'conf: {confidence_val:.2f}',
                    (30, 180), cv2.FONT_HERSHEY_SIMPLEX,
                    0.8, (255, 255, 0), 2)
    else:
        cv2.putText(frame, 'Show hand...',
                    (30, 140), cv2.FONT_HERSHEY_SIMPLEX,
                    1.5, (100, 100, 100), 2)

    cv2.imshow('SignSpeak - ABC Model', frame)

    if cv2.waitKey(1) & 0xFF == ord('q'):
        break

landmarker.close()
cap.release()
cv2.destroyAllWindows()
print("👋 Closed!")
# ```

# ---

# ## File structure
# ```
# your_folder/
#   ├── app.py
#   ├── hand_landmarker.task
#   └── ABCD_MODEL/
#         ├── model_weights_97.weights.h5
#         └── classes_97_last.npy