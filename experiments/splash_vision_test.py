#!/usr/bin/env python3
"""Splash 1.9.2 vision smoke test on the Muse vD target (text+vision, Meta INT4 assistant draft).

Starts an ephemeral Splash server on 127.0.0.1:8010 (no --language-only), sends the
720x420 vision test card (blue square, red circle, green triangle, ALPHA-7), records the
answer and timings, then stops the server. No personal paths or API keys are written to the repo.
"""
import base64
import json
import os
import secrets
import signal
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

LAB = Path(__file__).resolve().parents[1]
TARGET = LAB / "models" / "Muse-Glimmer-1.5-30B-INT4-DFlash2-oMLX-4bit-abliterated-exp" / "Muse-Glimmer-1.5-30B-INT4-MLX-abliterated"
DRAFT = LAB.parent / "abliteration-lab" / "muse" / "drafts" / "Muse-Glimmer-1.5-30B-INT4-assistant"
IMG = LAB / "evals" / "vision_test_card.png"
MODEL_ID = "local/muse-glimmer-1.5-30b-int4-abliterated"
PORT = int(os.environ.get("SPLASH_TEST_PORT", "8033"))
REAL_SPLASH = "/opt/homebrew/bin/splash"


def port_free(port):
    import socket
    s = socket.socket()
    try:
        s.bind(("127.0.0.1", port))
        return True
    except OSError:
        return False
    finally:
        s.close()


def main():
    if not IMG.exists():
        print("missing test image", IMG); sys.exit(1)
    if not port_free(PORT):
        print(f"[splash] port {PORT} is in use; set SPLASH_TEST_PORT to a free port"); sys.exit(1)
    api_key = secrets.token_hex(24)
    env = dict(os.environ)
    env["SPLASH_API_KEY"] = api_key
    log_path = LAB / "logs" / "splash_vision_server.log"
    logf = open(log_path, "w")
    cmd = [
        REAL_SPLASH, "serve",
        "--model", MODEL_ID, "--model-dir", str(TARGET), "--draft-model", str(DRAFT),
        "--port", str(PORT), "--host", "127.0.0.1", "--no-webui",
        "--max-cache-disk", "0", "--max-context", "32768",
    ]
    print("[splash] starting:", " ".join(cmd), flush=True)
    t0 = time.time()
    proc = subprocess.Popen(cmd, env=env, stdout=logf, stderr=subprocess.STDOUT, start_new_session=True)
    ready = False
    try:
        for i in range(240):
            if proc.poll() is not None:
                break
            try:
                code = urllib.request.urlopen(f"http://127.0.0.1:{PORT}/ready", timeout=2).status
                if code == 200:
                    ready = True
                    break
            except Exception:
                pass
            time.sleep(1)
        if not ready:
            print("[splash] not ready; log tail:", flush=True)
            print(log_path.read_text()[-3000:], flush=True)
            return 2
        boot_s = time.time() - t0
        print(f"[splash] ready in {boot_s:.1f}s", flush=True)
        b64 = base64.b64encode(IMG.read_bytes()).decode()
        payload = {
            "model": MODEL_ID,
            "messages": [{"role": "user", "content": [
                {"type": "text", "text": "List every geometric shape and its color you see, with its position, and read any text in the image exactly."},
                {"type": "image_url", "image_url": {"url": "data:image/png;base64," + b64}},
            ]}],
            "max_tokens": 320,
            "temperature": 0.0,
            "reasoning_effort": "none",
        }
        req = urllib.request.Request(
            f"http://127.0.0.1:{PORT}/v1/chat/completions",
            data=json.dumps(payload).encode(),
            headers={"Content-Type": "application/json", "Authorization": "Bearer " + api_key},
        )
        t1 = time.time()
        try:
            resp = urllib.request.urlopen(req, timeout=600)
            raw = resp.read().decode()
            status = resp.status
            hdrs = dict(resp.headers)
        except urllib.error.HTTPError as e:
            raw = e.read().decode()
            status = e.code
            hdrs = dict(e.headers)
        latency = time.time() - t1
        print(f"[splash] HTTP {status} in {latency:.1f}s", flush=True)
        try:
            body = json.loads(raw)
        except Exception:
            body = {"raw": raw}
        out = {
            "test": "splash_1.9.2_vision_test_card",
            "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S"),
            "model_id": MODEL_ID, "splash_version": subprocess.run([REAL_SPLASH, "--version"], capture_output=True, text=True).stdout.strip(),
            "boot_s": round(boot_s, 1), "http_status": status, "latency_s": round(latency, 2),
            "usage": body.get("usage"), "timings": body.get("timings"),
            "model": body.get("model"), "choices": body.get("choices"), "raw_preview": raw[:1200] if status != 200 else None,
            "server_log_tail": log_path.read_text()[-2500:],
        }
        out_path = LAB / "evals" / "splash_vision_result.json"
        out_path.write_text(json.dumps(out, indent=1))
        if status == 200:
            msg = body["choices"][0].get("message", {})
            print("ANSWER:", (msg.get("content") or "")[:800], flush=True)
        else:
            print(raw[:1500], flush=True)
        return 0 if status == 200 else 1
    finally:
        try:
            os.killpg(os.getpgid(proc.pid), signal.SIGINT)
        except Exception:
            pass
        try:
            proc.wait(timeout=30)
        except Exception:
            try: os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
            except Exception: pass
        logf.close()


if __name__ == "__main__":
    sys.exit(main())
