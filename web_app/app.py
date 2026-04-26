import os
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '2'  # Suppress TensorFlow INFO and WARNING logs
os.environ['TF_ENABLE_ONEDNN_OPTS'] = '0' # Suppress oneDNN warnings

import base64
import io
import numpy as np
from flask import Flask, request, jsonify
from flask_cors import CORS
from PIL import Image
import tensorflow as tf
tf.get_logger().setLevel('ERROR') # Suppress Python-level TensorFlow warnings
from tensorflow.keras import layers
from model_def import ConvAutoencoder, get_activation_layer
import cv2



# ---------------------------------------------------------------------------
# App setup
# ---------------------------------------------------------------------------

# Define paths relative to this script
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL_PATH = os.path.join(BASE_DIR, 'cloud_anomaly_detector.keras')

app = Flask(__name__)
CORS(app)

# ---------------------------------------------------------------------------
# Configuration — hardcoded from notebook outputs (no external JSON needed)
# Thresholds computed in the notebook:
#   p95     = 0.005014  (percentile 95 of reconstruction errors on normal train)
#   optimal = 0.001237  (Youden's J on ROC curve using test data)
# ---------------------------------------------------------------------------
config = {
    'img_size': 128,
    'threshold_p95': 0.005014,
    'threshold_optimal': 0.001237,
    'active_policy': 'p95',
    'active_threshold': 0.005014,
}

# ---------------------------------------------------------------------------
# Model loading — custom_objects ensures Keras can find our registered classes
# ---------------------------------------------------------------------------
model = None
try:
    print(f"Loading model from {MODEL_PATH}...")
    model = tf.keras.models.load_model(MODEL_PATH, custom_objects={
        'ConvAutoencoder': ConvAutoencoder,
        'get_activation_layer': get_activation_layer,
    })
    print("Model loaded successfully.")
except Exception as e:
    print(f"WARNING: Failed to load model: {e}")
    print("The /predict endpoint will return an error until the model is available.")


def get_base64_image(img_array):
    """Convert numpy image array to base64 PNG string."""
    img = Image.fromarray(img_array.astype('uint8'))
    buffered = io.BytesIO()
    img.save(buffered, format="PNG")
    return base64.b64encode(buffered.getvalue()).decode('utf-8')

@app.route('/health', methods=['GET'])
def health():
    return jsonify({"status": "ok", "model_loaded": model is not None})

@app.route('/config', methods=['GET'])
def get_config():
    return jsonify(config)

@app.route('/config/policy', methods=['POST'])
def set_policy():
    data = request.get_json()
    policy_name = data.get('policy', '')
    valid_policies = ('p95', 'optimal')
    if policy_name not in valid_policies:
        return jsonify({'error': f'Unknown policy: {policy_name}'}), 400
    config['active_policy'] = policy_name
    config['active_threshold'] = config.get(f'threshold_{policy_name}', config['active_threshold'])
    return jsonify(config)

@app.route('/predict', methods=['POST'])
def predict():
    if 'image' not in request.files:
        return jsonify({'error': 'No image provided in request'}), 400
    
    file = request.files['image']
    if file.filename == '':
        return jsonify({'error': 'Empty file provided'}), 400
        
    try:
        # Read and preprocess image
        img = Image.open(file.stream).convert('RGB')
        img_size = config.get('img_size', 128)
        img_resized = img.resize((img_size, img_size))
        
        # Convert to numpy array and normalize to [0, 1] range
        img_array = np.array(img_resized) / 255.0
        input_data = np.expand_dims(img_array, axis=0)
        
        if model is None:
            return jsonify({'error': 'Model not loaded on the server'}), 500
            
        # Predict (reconstruct the image)
        reconstruction = model.predict(input_data)
        
        # Compute Mean Squared Error (MSE)
        mse = np.mean(np.square(input_data - reconstruction), axis=(1, 2, 3))[0]
        
        # 1. Generate reconstruction image
        recon_img = (reconstruction[0] * 255).astype(np.uint8)
        recon_base64 = get_base64_image(recon_img)
        
        # 2. Generate heatmap based on absolute error
        diff = np.abs(input_data[0] - reconstruction[0])
        diff_gray = np.mean(diff, axis=-1)
        
        # Normalize the difference for the heatmap
        max_diff = np.max(diff_gray)
        min_diff = np.min(diff_gray)
        if max_diff > min_diff:
            diff_norm = (diff_gray - min_diff) / (max_diff - min_diff)
        else:
            diff_norm = np.zeros_like(diff_gray)
            
        diff_uint8 = (diff_norm * 255).astype(np.uint8)
        heatmap = cv2.applyColorMap(diff_uint8, cv2.COLORMAP_JET)
        heatmap_rgb = cv2.cvtColor(heatmap, cv2.COLOR_BGR2RGB)
        
        # Overlay heatmap on original image for better context
        orig_uint8 = (img_array * 255).astype(np.uint8)
        heatmap_overlay = cv2.addWeighted(orig_uint8, 0.5, heatmap_rgb, 0.5, 0)
        heatmap_base64 = get_base64_image(heatmap_overlay)
        
        # Determine anomaly based on threshold
        threshold = config.get('active_threshold', 0.005014)
        is_anomaly = bool(mse > threshold)
        
        return jsonify({
            'is_anomaly': is_anomaly,
            'label': 'Anomalie détectée' if is_anomaly else 'Image normale',
            'error_score': float(mse),
            'active_threshold': float(threshold),
            'active_policy': config.get('active_policy', 'p95'),
            'reconstruction_png_base64': recon_base64,
            'heatmap_png_base64': heatmap_base64
        })
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
