# XPrime

Tally Prime 7.2 Accounting Automation Dashboard.

## Setup

### Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# edit .env with your values
uvicorn main:app --host 0.0.0.0 --port 8000
```

### Frontend
Open `frontend/index.html` in a browser or serve it with any static server.

### Local Agent
```bash
cd local_agent
python bridge.py
```
Synces with local Tally on `localhost:9000`.
