import os
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '2'  # Suppress TensorFlow INFO and WARNING logs
os.environ['TF_ENABLE_ONEDNN_OPTS'] = '0' # Suppress oneDNN warnings

import json
import base64
import io
import numpy as np
from flask import Flask, request, jsonify
from flask_cors import CORS
from PIL import Image
import tensorflow as tf
tf.get_logger().setLevel('ERROR') # Suppress Python-level TensorFlow warnings
from tensorflow.keras import layers
from tensorflow.keras.models import Model
import cv2

# ---------------------------------------------------------------------------
# Custom model class – must be registered BEFORE loading the .keras file
# ---------------------------------------------------------------------------

def get_activation_layer(name):
    name = name.lower()
    if name == "relu":
        return layers.ReLU()
    if name == "leaky_relu":
        return layers.LeakyReLU(negative_slope=0.1)
    if name == "elu":
        return layers.ELU()
    raise ValueError(f"Unsupported activation: {name}")


@tf.keras.utils.register_keras_serializable(package="", name="ConvAutoencoder")
class ConvAutoencoder(Model):
    # NOTE: defaults MUST match the trained model since the saved config
    # doesn't include these params (get_config was missing when model was saved).
    def __init__(self, latent_dim=256, num_filters=None, activation="relu",
                 dropout_rate=0.2, input_shape=(128, 128, 3), **kwargs):
        super().__init__(**kwargs)
        if num_filters is None:
            num_filters = [32, 64, 128]

        self.latent_dim = latent_dim
        self.num_filters = num_filters
        self.activation_name = activation
        self.dropout_rate = dropout_rate
        self.input_image_shape = input_shape

        # Encoder
        self.encoder_blocks = []
        for f in num_filters:
            block = [
                layers.Conv2D(f, kernel_size=3, strides=2, padding="same"),
                layers.BatchNormalization(),
                get_activation_layer(activation),
            ]
            if dropout_rate > 0:
                block.append(layers.Dropout(dropout_rate))
            self.encoder_blocks.append(tf.keras.Sequential(block))

        self.flatten = layers.Flatten()
        self.bottleneck = layers.Dense(latent_dim)

        # Spatial dimensions after downsampling
        h, w, c = input_shape
        for _ in num_filters:
            h = int(np.ceil(h / 2))
            w = int(np.ceil(w / 2))
        self.encoded_h, self.encoded_w, self.encoded_c = h, w, num_filters[-1]
        self.encoded_units = self.encoded_h * self.encoded_w * self.encoded_c

        # Decoder
        self.decoder_dense = layers.Dense(self.encoded_units)
        self.decoder_reshape = layers.Reshape(
            (self.encoded_h, self.encoded_w, self.encoded_c))

        self.decoder_blocks = []
        for f in reversed(num_filters[:-1]):
            block = [
                layers.Conv2DTranspose(f, kernel_size=3, strides=2, padding="same"),
                layers.BatchNormalization(),
                get_activation_layer(activation),
            ]
            if dropout_rate > 0:
                block.append(layers.Dropout(dropout_rate))
            self.decoder_blocks.append(tf.keras.Sequential(block))

        self.final_upsample = layers.Conv2DTranspose(
            filters=num_filters[0], kernel_size=3, strides=2,
            padding="same", activation="relu"
        )
        self.output_layer = layers.Conv2D(
            3, kernel_size=3, padding="same", activation="sigmoid")

    def get_config(self):
        config = super().get_config()
        config.update({
            "latent_dim": self.latent_dim,
            "num_filters": self.num_filters,
            "activation": self.activation_name,
            "dropout_rate": self.dropout_rate,
            "input_shape": self.input_image_shape,
        })
        return config

    def call(self, inputs, training=False):
        x = inputs
        for block in self.encoder_blocks:
            x = block(x, training=training)

        x = self.flatten(x)
        z = self.bottleneck(x)

        x = self.decoder_dense(z)
        x = self.decoder_reshape(x)

        for block in self.decoder_blocks:
            x = block(x, training=training)

        x = self.final_upsample(x)
        x = self.output_layer(x)

        # Ensure output matches input spatial dimensions
        x = tf.image.resize(x, size=self.input_image_shape[:2],
                            method="bilinear")
        return x

# ---------------------------------------------------------------------------
# App setup
# ---------------------------------------------------------------------------

# Define paths relative to this script
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG_PATH = os.path.join(BASE_DIR, 'threshold_config.json')
MODEL_PATH = os.path.join(BASE_DIR, 'cloud_anomaly_detector.keras')

app = Flask(__name__)
CORS(app)

# Load configuration
try:
    with open(CONFIG_PATH, 'r', encoding='utf-8') as f:
        config = json.load(f)
except Exception as e:
    print(f"Warning: Could not load config from {CONFIG_PATH}. Using defaults. Error: {e}")
    config = {
        "img_size": 128,
        "active_threshold": 0.00164,
        "active_policy": "calibre"
    }

# Load model
model = None
try:
    # The .keras file was saved without get_config(), so load_model can't
    # reconstruct the architecture. Instead we build it manually and load weights.
    import zipfile, tempfile, shutil

    model = ConvAutoencoder(
        latent_dim=256,
        num_filters=[32, 64],
        activation="leaky_relu",
        dropout_rate=0.2,
        input_shape=(128, 128, 3),
    )
    # Build the model so layers are created
    dummy = tf.zeros((1, 128, 128, 3))
    _ = model(dummy, training=False)

    # Extract the weights h5 from the .keras zip and load them
    tmp_dir = os.path.join(BASE_DIR, 'web_app', '_tmp_weights')
    os.makedirs(tmp_dir, exist_ok=True)
    with zipfile.ZipFile(MODEL_PATH, 'r') as zf:
        zf.extract('model.weights.h5', tmp_dir)
    weights_path = os.path.join(tmp_dir, 'model.weights.h5')
    model.load_weights(weights_path)
    shutil.rmtree(tmp_dir, ignore_errors=True)

    model.compile(optimizer='adam', loss='mse')
    print("Model loaded successfully.")
except Exception as e:
    import traceback
    traceback.print_exc()
    print(f"Error loading model from {MODEL_PATH}: {e}")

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
    valid_policies = ('calibre', 'p95')
    if policy_name not in valid_policies:
        return jsonify({'error': f'Unknown policy: {policy_name}'}), 400
    config['active_policy'] = policy_name
    config['active_threshold'] = config.get(f'threshold_{policy_name}', config['active_threshold'])
    # Persist to disk
    try:
        with open(CONFIG_PATH, 'w', encoding='utf-8') as f:
            json.dump(config, f, indent=2)
    except Exception:
        pass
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
        threshold = config.get('active_threshold', 0.00164)
        is_anomaly = bool(mse > threshold)
        
        return jsonify({
            'is_anomaly': is_anomaly,
            'label': 'Anomalie détectée' if is_anomaly else 'Image normale',
            'error_score': float(mse),
            'active_threshold': float(threshold),
            'active_policy': config.get('active_policy', 'calibre'),
            'reconstruction_png_base64': recon_base64,
            'heatmap_png_base64': heatmap_base64
        })
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
