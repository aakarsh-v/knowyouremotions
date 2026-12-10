import tokenize
from fastapi import FastAPI
from pydantic import BaseModel, Field
import re
app = FastAPI()

@app.get('/')
def greet():
    return {
        'Hello from Aakarsh'
    }


model_path = "Artifacts/BiGRU_Modle.keras"

tokenizer_path = "Artifacts/tokenizer.pkl"

max_sequence_length = 50

emotion_labels = ["sadness", "joy", "love", "anger", "fear", "surprise"]

EMOTION_EMOJIS = {
    "sadness": "😢",
    "joy": "😄",
    "love": "❤️",
    "anger": "😠",
    "fear": "😨",
    "surprise": "😲",
}


def preprocess_text(text: str) -> str:
    text = text.lower()
    text = re.sub(r"'", "", text)
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    rext = re.sub(r"\s+", " ", text).strip()
    return text

def TextInput(BaseModel):
    text: str = Field(
        ...,
        min_length = 1,
        max_length = 2000,
        description = "The sentence to analyze",
        json_schema_extra={
            "example" : "I feel so happy and excited"
        }
    )


class PredictionResponse(BaseModel):
    text: str
    predicted_emotion: str
    confidence: float
    all_probabilities: dict[str, float]


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool