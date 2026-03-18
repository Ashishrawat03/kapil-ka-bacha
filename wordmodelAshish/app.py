import cv2
import os
import numpy as np
import tensorflow as tf
from collections import deque
from mediapipe.tasks import python
from mediapipe.tasks.python.vision import HandLandmarker, HandLandmarkerOptions, RunningMode
import mediapipe as mp

# ── Load Word Model ────────────────────────────────────────────────────────
print("⏳ Loading word model...")

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# ─────────────────────────────────────────────────────────────────────────────
# MANUAL MODEL RECONSTRUCTION
# The JSON architecture has a Lambda layer with serialized bytecode that is
# incompatible between Python versions (bad marshal data). Reconstructing the
# model manually avoids this.
# ─────────────────────────────────────────────────────────────────────────────

def reconstruct_model():
    input_layer = tf.keras.layers.Input(shape=(30, 126), name='input_layer_1')

    # Bidirectional LSTMs
    x = tf.keras.layers.Bidirectional(tf.keras.layers.LSTM(256, return_sequences=True), name='bidirectional_2')(input_layer)
    x = tf.keras.layers.Dropout(0.3, name='dropout_5')(x)

    x_lstm2 = tf.keras.layers.Bidirectional(tf.keras.layers.LSTM(128, return_sequences=True), name='bidirectional_3')(x)
    x = tf.keras.layers.Dropout(0.3, name='dropout_6')(x_lstm2)

    # Attention Mechanism
    att = tf.keras.layers.Dense(1, activation='tanh', name='dense_3')(x)
    att = tf.keras.layers.Flatten(name='flatten')(att)
    att = tf.keras.layers.Activation('softmax', name='activation')(att)
    att = tf.keras.layers.RepeatVector(256, name='repeat_vector')(att)
    att = tf.keras.layers.Permute((2, 1), name='permute')(att)

    x = tf.keras.layers.Multiply(name='multiply')([x, att])
    x = tf.keras.layers.Lambda(lambda x: tf.reduce_sum(x, axis=1), name='lambda')(x)

    # Classification Head
    x = tf.keras.layers.Dense(256, activation='relu', name='dense_4')(x)
    x = tf.keras.layers.BatchNormalization(name='batch_normalization_1')(x)
    x = tf.keras.layers.Dropout(0.4, name='dropout_7')(x)

    x = tf.keras.layers.Dense(128, activation='relu', name='dense_5')(x)
    x = tf.keras.layers.BatchNormalization(name='batch_normalization_2')(x)
    x = tf.keras.layers.Dropout(0.3, name='dropout_8')(x)

    output_layer = tf.keras.layers.Dense(14, activation='softmax', name='dense_6')(x)

    return tf.keras.models.Model(inputs=input_layer, outputs=output_layer)

# Reconstruct and load
model = reconstruct_model()
model.load_weights(os.path.join(BASE_DIR, 'WORD_MODEL', 'model_weights.weights.h5'))
word_classes = np.load(os.path.join(BASE_DIR, 'WORD_MODEL', 'word_classes.npy'), allow_pickle=True)

print(f"✅ Model loaded — {len(word_classes)} classes")
print(f"   Words: {list(word_classes)}")

# ── MediaPipe Setup ───────────────────────────────────────────────
options = HandLandmarkerOptions(
    base_options=python.BaseOptions(
        model_asset_path=os.path.join(BASE_DIR, 'WORD_MODEL', 'hand_landmarker.task')
    ),
    running_mode=RunningMode.VIDEO,
    num_hands=1,
    min_hand_detection_confidence=0.5,
    min_hand_presence_confidence=0.5,
    min_tracking_confidence=0.5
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

# ── Normalize ─────────────────────────────────────────────────────
def normalize_sequence(seq):
    result = np.zeros_like(seq)
    for i, frame in enumerate(seq):
        left  = frame[:63].reshape(21, 3)
        right = frame[63:].reshape(21, 3)
        if np.any(left != 0):
            max_val = np.max(np.abs(left))
            if max_val > 0:
                left = left / max_val
        if np.any(right != 0):
            max_val = np.max(np.abs(right))
            if max_val > 0:
                right = right / max_val
        result[i] = np.concatenate([left.flatten(), right.flatten()])
    return result

# ── Buffers ───────────────────────────────────────────────────────
frame_buffer   = deque(maxlen=30)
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
    left_hand  = np.zeros(63)
    right_hand = np.zeros(63)
    hand_found = False

    if result.hand_landmarks and result.handedness:
        hand_found    = True
        no_hand_count = 0

        for hand_lm, handedness in zip(result.hand_landmarks, result.handedness):
            label = handedness[0].category_name

            lm = []
            for point in hand_lm:
                lm.extend([point.x, point.y, point.z])

            if label == 'Left':
                left_hand = np.array(lm)
            else:
                right_hand = np.array(lm)

            # Draw skeleton
            for connection in HAND_CONNECTIONS:
                x0 = int(hand_lm[connection[0]].x * w)
                y0 = int(hand_lm[connection[0]].y * h)
                x1 = int(hand_lm[connection[1]].x * w)
                y1 = int(hand_lm[connection[1]].y * h)
                cv2.line(frame, (x0, y0), (x1, y1), (0, 255, 0), 2)

            for point in hand_lm:
                cx, cy = int(point.x * w), int(point.y * h)
                cv2.circle(frame, (cx, cy), 4, (255, 0, 0), -1)

    else:
        no_hand_count += 1
        if no_hand_count > 10:
            frame_buffer.clear()
            prediction     = ""
            confidence_val = 0.0

    # Add to buffer
    combined = np.concatenate([left_hand, right_hand])
    frame_buffer.append(combined)

    # Predict when buffer full
    if len(frame_buffer) == 30 and hand_found:
        seq  = np.array(frame_buffer)
        seq  = normalize_sequence(seq)
        seq  = seq.reshape(1, 30, 126)

        pred           = model.predict(seq, verbose=0)
        confidence_val = float(np.max(pred))
        class_idx      = int(np.argmax(pred))

        if confidence_val >= 0.65:
            prediction = str(word_classes[class_idx])

    # ── UI ────────────────────────────────────────────────────────
    cv2.rectangle(frame, (0, 0), (w, 60), (0, 0, 0), -1)

    buf_len   = len(frame_buffer)
    bar_width = int((buf_len / 30) * w)
    cv2.rectangle(frame, (0, 55), (bar_width, 60), (0, 255, 100), -1)

    cv2.putText(frame, f'Buffer: {buf_len}/30',
                (10, 20), cv2.FONT_HERSHEY_SIMPLEX,
                0.6, (255, 255, 255), 1)

    hand_status = f'Hands: {len(result.hand_landmarks) if result.hand_landmarks else 0}'
    cv2.putText(frame, hand_status,
                (10, 42), cv2.FONT_HERSHEY_SIMPLEX,
                0.6, (0, 255, 0) if hand_found else (0, 0, 255), 1)

    if prediction:
        cv2.putText(frame, prediction.upper(),
                    (30, 130), cv2.FONT_HERSHEY_SIMPLEX,
                    3, (0, 255, 0), 4)
        cv2.putText(frame, f'conf: {confidence_val:.2f}',
                    (30, 165), cv2.FONT_HERSHEY_SIMPLEX,
                    0.8, (255, 255, 0), 2)
    else:
        cv2.putText(frame, 'Waiting...',
                    (30, 130), cv2.FONT_HERSHEY_SIMPLEX,
                    1.5, (100, 100, 100), 2)

    cv2.imshow('SignSpeak - Word Model', frame)

    if cv2.waitKey(1) & 0xFF == ord('q'):
        break

landmarker.close()
cap.release()
cv2.destroyAllWindows()
print("👋 Closed!")