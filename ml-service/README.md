# Finance ML Sidecar

This service provides real ML inference for the finance module.

## Endpoints

- `GET /health`
- `POST /fraud/score` (IsolationForest)
- `POST /insights/forecast` (LinearRegression)
- `POST /insights/segment` (KMeans)

## Run

```bash
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8090 --reload
```
