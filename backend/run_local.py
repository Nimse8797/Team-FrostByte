"""Run from the repo root: USE_STUBS=1 ROUTE_PROVIDER=fixture python -m backend.run_local"""
import json
from http.server import BaseHTTPRequestHandler, HTTPServer

from backend.api.handler import lambda_handler


class H(BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "http://localhost:5173")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Methods", "GET,POST,OPTIONS")

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def _go(self):
        body = self.rfile.read(int(self.headers.get("Content-Length") or 0)).decode()
        r = lambda_handler({"requestContext": {"http": {"method": self.command}},
                            "rawPath": self.path, "body": body}, None)
        self.send_response(r["statusCode"])
        self._cors()
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(r["body"].encode())

    do_GET = do_POST = _go


HTTPServer(("127.0.0.1", 8000), H).serve_forever()
