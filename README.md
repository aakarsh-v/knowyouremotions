# Undertone — Real-Time Emotion Classification

**Undertone** is a full-stack NLP web application that classifies English sentences into six emotions (**sadness**, **joy**, **love**, **anger**, **fear**, **surprise**) using a stacked Bidirectional GRU (BiGRU) neural network served via **FastAPI** and visualized on an interactive **HTML5 Canvas** particle field.

---

## System Architecture

```mermaid
flowchart LR
    U["Browser UI (HTML / CSS / Canvas JS)"] -->|"POST /predict { text }"| API["FastAPI App (main.py)"]
    API -->|"lifespan startup (loaded once)"| ART["Artifacts (BiGRU_Modle.keras + tokenizer.pkl)"]
    API -->|"GET /health"| HL["HealthResponse { status, model_loaded }"]
    API -->|"1. Regex Clean"| PP["preprocess_text()"]
    PP -->|"2. Word -> ID (10k vocab)"| TOK["Keras Tokenizer"]
    TOK -->|"3. Post-Pad / Truncate (T=50)"| PAD["pad_sequences(maxlen=50)"]
    PAD -->|"4. Forward Pass"| MODEL["Stacked BiGRU (3.45M params)"]
    MODEL -->|"JSON { predicted_emotion, confidence, all_probabilities }"| U
```

### Request & Serving Flow
1. **Startup (`lifespan`):** FastAPI loads [BiGRU_Modle.keras](Artifacts/BiGRU_Modle.keras) and [tokenizer.pkl](Artifacts/tokenizer.pkl) into memory once on startup so inference requests avoid disk I/O overhead.
2. **Validation (`TextInput`):** Pydantic enforces non-empty text (`1` to `2000` characters).
3. **Preprocessing & Tokenization:** Text is lowercased, stripped of apostrophes and non-alphanumeric characters, mapped to integer token IDs (`num_words=10000`, `<unk>=1`), and post-padded/truncated to length `50`.
4. **Inference & Response (`PredictionResponse`):** The BiGRU model outputs a 6-class Softmax probability distribution, and the frontend animates 700 Canvas particles, color theme, and probability bars based on the prediction.

---

## Model Architecture (`3,454,662` Trainable Parameters)

| Layer | Type | Config | Output Shape | Parameters |
| --- | --- | --- | --- | ---: |
| `embedding_3` | `Embedding` | `input_dim=10000`, `output_dim=300` | `(batch, 50, 300)` | `3,000,000` |
| `bidirectional` | `Bidirectional(GRU)` | `units=128`, `return_sequences=True`, `concat` | `(batch, 50, 256)` | `330,240` |
| `dropout_6` | `Dropout` | `rate=0.5` | `(batch, 50, 256)` | `0` |
| `bidirectional_1` | `Bidirectional(GRU)` | `units=64`, `return_sequences=False`, `concat` | `(batch, 128)` | `123,648` |
| `dropout_7` | `Dropout` | `rate=0.5` | `(batch, 128)` | `0` |
| `dense_3` | `Dense` | `units=6`, `activation='softmax'` | `(batch, 6)` | `774` |
| **Total** | | | | **`3,454,662`** |

---

## Mathematical Pipeline Summary

1. **Tokenization & Padding (`T = 50`):**
   - Each cleaned word $w_t$ is mapped to an integer index $x_t \in \{1, \dots, 9999\}$ (or `1` for `<unk>`).
   - `pad_sequences(..., maxlen=50, padding="post", truncating="post")` maps the sequence to $\mathbf{x} \in \mathbb{Z}^{50}$ by appending `0`s after the end of shorter sentences.
2. **Embedding Lookup (`3,000,000` params):**
   - A trainable matrix $E \in \mathbb{R}^{10000 \times 300}$ maps each token ID $x_t$ to a dense vector $\mathbf{e}_t = E[x_t] \in \mathbb{R}^{300}$, producing $X \in \mathbb{R}^{50 \times 300}$.
3. **Stacked Bidirectional GRUs (`330,240` + `123,648` params):**
   - At each timestep $t$, each GRU cell computes:
     $$\mathbf{z}_t = \sigma(W_z \mathbf{e}_t + \mathbf{b}_{iz} + U_z \mathbf{h}_{t-1} + \mathbf{b}_{hz})$$
     $$\mathbf{r}_t = \sigma(W_r \mathbf{e}_t + \mathbf{b}_{ir} + U_r \mathbf{h}_{t-1} + \mathbf{b}_{hr})$$
     $$\tilde{\mathbf{h}}_t = \tanh\big(W_h \mathbf{e}_t + \mathbf{b}_{ih} + \mathbf{r}_t \odot (U_h \mathbf{h}_{t-1} + \mathbf{b}_{hh})\big)$$
     $$\mathbf{h}_t = (1 - \mathbf{z}_t) \odot \mathbf{h}_{t-1} + \mathbf{z}_t \odot \tilde{\mathbf{h}}_t$$
   - **BiGRU Layer 1** (`return_sequences=True`) concatenates forward ($t = 1 \to 50$) and backward ($t = 50 \to 1$) hidden states at every timestep: $\mathbf{h}_t^{(1)} = [\overrightarrow{\mathbf{h}}_t; \overleftarrow{\mathbf{h}}_t] \in \mathbb{R}^{256}$.
   - **BiGRU Layer 2** (`return_sequences=False`) outputs only the final bidirectional summary vector: $\mathbf{h}^{(2)} = [\overrightarrow{\mathbf{h}}_{50}^{(2)}; \overleftarrow{\mathbf{h}}_{1}^{(2)}] \in \mathbb{R}^{128}$.
4. **Dropout (`p = 0.5`):**
   - Applies inverted dropout during training (scales retained activations by $\frac{1}{1-p} = 2$) and acts as identity during inference.
5. **Linear Projection & Softmax (`774` params):**
   - Computes class logits $\mathbf{z} = W\mathbf{h}^{(2)} + \mathbf{b}$ ($W \in \mathbb{R}^{6 \times 128}, \mathbf{b} \in \mathbb{R}^6$) and converts them into probabilities:
     $$P(y = k \mid \mathbf{x}) = \frac{e^{z_k}}{\sum_{j=1}^{6} e^{z_j}}, \qquad \hat{y} = \arg\max_{k} P(y = k \mid \mathbf{x})$$

---

## Project Structure

```text
.
├── Artifacts/
│   ├── BiGRU_Modle.keras    # Trained Keras BiGRU model
│   └── tokenizer.pkl        # Fitted Keras Tokenizer (10,000 words)
├── static/
│   ├── index.html           # UI layout and example prompts
│   ├── style.css            # Light/dark theme and responsive layout
│   └── script.js            # 700-particle Canvas engine & API client
├── main.py                  # FastAPI server, preprocessing, and inference
├── python-version           # Target Python version (3.12.11)
└── requirements.txt         # Python dependencies
```

---

## API Endpoints

- `GET /` — Serves the interactive web UI (`static/index.html`).
- `GET /health` — Returns `{ "status": "Server is running", "model_loaded": true|false }`.
- `POST /predict` — Accepts `{ "text": "..." }` and returns:
  ```json
  {
    "text": "I feel thrilled that everything went perfectly today",
    "predicted_emotion": "joy",
    "confidence": 0.997,
    "all_probabilities": {
      "sadness": 0.0001,
      "joy": 0.997,
      "love": 0.002,
      "anger": 0.0002,
      "fear": 0.0001,
      "surprise": 0.0006
    }
  }
  ```

---

## Run Locally

> Built for **Python `3.12.11`** (see `python-version`).

```bash
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn main:app --reload
```

Open `http://127.0.0.1:8000` in your browser (or `http://127.0.0.1:8000/docs` for Swagger UI).

> **Tip for best predictions:** Include explicit emotional phrasing such as *"feel"* or *"feeling"* (e.g., *"I feel happy that I got the job"*), matching the phrasing style the model was trained on.
