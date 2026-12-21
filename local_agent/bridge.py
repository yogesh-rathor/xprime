# XPrime - Local Tally localhost:9000 sync script

import os
import time
import re
import sys
import requests

BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:8000")
TALLY_URL = os.getenv("TALLY_URL", "http://localhost:9000")
POLL_INTERVAL = int(os.getenv("POLL_INTERVAL", "3"))

HEADERS = {"Content-Type": "application/xml"}


def log(msg):
    print(f"[{time.strftime('%H:%M:%S')}] {msg}", flush=True)


def poll_pending():
    try:
        resp = requests.get(f"{BACKEND_URL}/api/vouchers/pending", timeout=10)
        resp.raise_for_status()
        return resp.json()
    except Exception as e:
        log(f"Backend poll failed: {e}")
        return []


def push_to_tally(xml_payload):
    try:
        resp = requests.post(TALLY_URL, data=xml_payload, headers=HEADERS, timeout=30)
        text = resp.text or ""
        created = len(re.findall(r"<CREATED[^>]*>(\d+)</CREATED>", text))
        altered = len(re.findall(r"<ALTERED[^>]*>(\d+)</ALTERED>", text))
        if created > 0 or altered > 0:
            return "synced", text[:500]
        return "error", f"Tally responded but no vouchers created/altered. HTTP {resp.status_code}: {text[:500]}"
    except requests.exceptions.ConnectionError:
        return "error", "Tally is not running on localhost:9000. Start Tally Prime and enable TDK/Server."
    except Exception as e:
        return "error", str(e)[:500]


def report_status(voucher_id, status, tally_response):
    try:
        requests.post(
            f"{BACKEND_URL}/api/vouchers/{voucher_id}/status",
            json={"status": status, "tally_response": tally_response},
            timeout=10,
        )
    except Exception as e:
        log(f"Failed to report status for {voucher_id}: {e}")


def main():
    log(f"XPrime Tally Bridge started")
    log(f"Backend: {BACKEND_URL}")
    log(f"Tally:   {TALLY_URL}")
    log(f"Poll interval: {POLL_INTERVAL}s")
    log("Press Ctrl+C to stop\n")

    while True:
        try:
            pending = poll_pending()
        except Exception as e:
            log(f"Poll error: {e}")
            time.sleep(POLL_INTERVAL)
            continue

        if not pending:
            time.sleep(POLL_INTERVAL)
            continue

        log(f"Found {len(pending)} pending voucher(s)")

        for v in pending:
            vid = v.get("id")
            vtype = v.get("voucher_type", "Purchase")
            company = v.get("company_name", "")
            xml = v.get("xml_payload", "")

            log(f"Pushing {vtype} voucher {vid[:8]}... ({company})")
            status, response = push_to_tally(xml)
            report_status(vid, status, response)
            log(f"  -> {status.upper()}: {response[:120]}")

        time.sleep(POLL_INTERVAL)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        log("Bridge stopped by user.")
        sys.exit(0)
