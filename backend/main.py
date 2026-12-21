# XPrime - FastAPI backend entry point

import os
import json
import uuid
from datetime import datetime
from typing import List, Optional, Dict, Any

from fastapi import FastAPI, UploadFile, File, HTTPException, Form
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import tally_xml

app = FastAPI(title="XPrime Tally Bridge API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory voucher queue
voucher_queue: List[Dict[str, Any]] = []


class XmlQueueItem(BaseModel):
    xml_payload: str
    voucher_type: str = "Purchase"
    company_name: str = ""


class VoucherStatusUpdate(BaseModel):
    status: str  # "synced" or "error"
    tally_response: Optional[str] = None


@app.get("/api/health")
async def health():
    pending = sum(1 for v in voucher_queue if v.get("status") == "pending")
    return {"status": "ok", "pending_count": pending}


@app.post("/api/xml/queue")
async def queue_xml(item: XmlQueueItem):
    vid = str(uuid.uuid4())
    voucher = {
        "id": vid,
        "status": "pending",
        "voucher_type": item.voucher_type,
        "company_name": item.company_name,
        "xml_payload": item.xml_payload,
        "created_at": datetime.utcnow().isoformat(),
        "tally_response": None,
    }
    voucher_queue.append(voucher)
    return {"id": vid, "status": "pending", "message": "Voucher queued"}


@app.get("/api/vouchers/pending")
async def get_pending():
    return [v for v in voucher_queue if v.get("status") == "pending"]


@app.post("/api/vouchers/{voucher_id}/status")
async def update_voucher_status(voucher_id: str, update: VoucherStatusUpdate):
    for v in voucher_queue:
        if v["id"] == voucher_id:
            v["status"] = update.status
            v["tally_response"] = update.tally_response
            v["updated_at"] = datetime.utcnow().isoformat()
            return {"id": voucher_id, "status": update.status}
    raise HTTPException(status_code=404, detail="Voucher not found")


@app.post("/api/purchase/ocr")
async def purchase_ocr(file: UploadFile = File(...)):
    gemini_key = os.getenv("GEMINI_API_KEY")
    if not gemini_key:
        raise HTTPException(
            status_code=503,
            detail={
                "error": "GEMINI_API_KEY not configured.",
                "message": "Set GEMINI_API_KEY in Railway environment variables to enable OCR extraction.",
            },
        )

    contents = await file.read()
    # Placeholder: actual Gemini Vision call would go here.
    # Returns structured JSON for the frontend to review/edit.
    return {
        "supplier_name": "",
        "gstin": "",
        "invoice_no": "",
        "invoice_date": "",
        "state": "Madhya Pradesh",
        "purchase_type": "local",
        "items": [],
        "taxable_total": 0,
        "cgst": 0,
        "sgst": 0,
        "igst": 0,
        "round_off": 0,
        "grand_total": 0,
        "message": "OCR extraction not yet implemented. Configure GEMINI_API_KEY and wire up Gemini Vision.",
    }


@app.post("/api/bank/parse")
async def bank_parse(file: UploadFile = File(...)):
    """Placeholder bank statement parser. Returns structured rows for the frontend."""
    contents = await file.read()
    return {
        "rows": [],
        "message": "Bank statement parsing not yet implemented. Upload CSV/XLSX/PDF to preview.",
    }
