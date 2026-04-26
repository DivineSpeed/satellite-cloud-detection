import tensorflow as tf
from tensorflow.keras import layers, Model
import numpy as np

IMG_SIZE = 128


@tf.keras.utils.register_keras_serializable(package="Custom")
def get_activation_layer(name):
    name = name.lower()
    if name == "relu":
        return layers.ReLU()
    if name == "leaky_relu":
        return layers.LeakyReLU(negative_slope=0.1)
    if name == "elu":
        return layers.ELU()
    raise ValueError(f"Activation non supportée: {name}")


@tf.keras.utils.register_keras_serializable(package="Custom")
class ConvAutoencoder(Model):
    def __init__(self, latent_dim=64, num_filters=None, activation="relu",
                 dropout_rate=0.2, input_shape=(IMG_SIZE, IMG_SIZE, 3), **kwargs):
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
        self.decoder_reshape = layers.Reshape((self.encoded_h, self.encoded_w, self.encoded_c))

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
            filters=num_filters[0], kernel_size=3, strides=2, padding="same", activation="relu"
        )
        self.output_layer = layers.Conv2D(3, kernel_size=3, padding="same", activation="sigmoid")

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

        x = tf.image.resize(x, size=self.input_image_shape[:2], method="bilinear")
        return x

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
