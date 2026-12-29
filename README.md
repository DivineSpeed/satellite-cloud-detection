# Satellite Cloud Detection

**Finds clouds in satellite images with a neural network that has never been shown a cloud during training.**

![Python](https://img.shields.io/badge/Python-3-3776AB?logo=python&logoColor=white)
![TensorFlow](https://img.shields.io/badge/TensorFlow-Keras_3-FF6F00?logo=tensorflow&logoColor=white)
![Optuna](https://img.shields.io/badge/Optuna-30_trials-2B6CB0)
![Flask](https://img.shields.io/badge/Flask-API-3BABC3?logo=flask&logoColor=white)
![React](https://img.shields.io/badge/React-19-087EA4?logo=react&logoColor=white)

![An autoencoder redraws each image: a small error means no clouds, a large error means clouds](docs/images/how-it-works.svg)

## The idea

Cloudy images are often rare in a dataset, so there may be too few to train a classic classifier. This project turns the problem around: an autoencoder learns to redraw images **without** clouds. When it meets a cloud, it cannot redraw it well, and the size of the error gives the cloud away.

![Sample images from the dataset, without and with clouds](docs/images/samples.png)

## Highlights

- **No cloudy image needed for training:** the network learned from 1,050 cloud-free images only.
- **Automatic tuning:** Optuna compared 30 configurations of the network.
- **Shows where the clouds are:** a heatmap highlights the areas the network failed to redraw.
- **Web app:** drop an image to get the verdict, the error score, the redrawn image and the heatmap.
- **Two sensitivity levels:** choose between few false alarms and few missed clouds.

## Results

Measured on 325 images: 225 without clouds and 100 with clouds. The area under the ROC curve is **0.83**.

| Setting | Clouds found | False alarms | Precision | F1 score |
|---|:---:|:---:|:---:|:---:|
| **Strict** (`p95`) | 34 of 100 | 10 of 225 | 0.77 | 0.47 |
| **Balanced** (`optimal`) | 80 of 100 | 57 of 225 | 0.58 | 0.68 |

The strict threshold comes from the training images. The balanced one was chosen on these same test images, so expect slightly lower scores on new ones.

<details>
<summary><b>Charts: errors, ROC curve, training</b></summary>

**Redrawing error for images without clouds (green) and with clouds (red)**
![Distribution of the reconstruction errors with both thresholds](docs/images/error-distribution.png)

**ROC and precision-recall curves**
![ROC and precision-recall curves](docs/images/roc-curve.png)

**Training and validation error**
![Training curves](docs/images/training.png)

</details>

## Run it

Requires Python 3.10 to 3.12 and Node.js 20.19 or later.

**1. Get the project and the trained model** (97 MB)

```bash
git clone https://github.com/DivineSpeed/satellite-cloud-detection.git
cd satellite-cloud-detection
curl -LO https://github.com/DivineSpeed/satellite-cloud-detection/releases/latest/download/cloud_anomaly_detector.keras
```

**2. Start the API**

```bash
pip install -r web_app/requirements.txt
python web_app/app.py            # http://localhost:5000
```

**3. Start the web app**

```bash
cd web_app/frontend
npm install
npm run dev                      # http://localhost:5173
```

The interface is in French.

**Training it yourself:** open [`cloud_detection.ipynb`](cloud_detection.ipynb) on Kaggle with a GPU, and add the [Cloud Anomaly Detection Images](https://www.kaggle.com/datasets/ashoksrinivas/cloud-anomaly-detection-images) dataset.

## The network

| | |
|---|---|
| Input | 128 × 128 color images |
| Encoder | 2 convolution layers, then 64 values |
| Decoder | mirror of the encoder |
| Regularization | 20% dropout, batch normalization |
| Augmentation | small flips, rotations and zooms |
| Error measure | mean squared error between the original and the copy |

## Project structure

```
├── cloud_detection.ipynb    data, tuning, training and evaluation
└── web_app/
    ├── app.py               prediction API
    ├── model_def.py         the network
    └── frontend/            React interface
```
