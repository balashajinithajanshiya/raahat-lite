import os
import sys
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(BASE, "hello_world"))

os.environ["DYNAMODB_ENDPOINT"] = "http://127.0.0.1:8000"
os.environ["TABLE_NAME"] = "Incidents"

from app import lambda_handler

class APIHandler(BaseHTTPRequestHandler):
    def handle_request(self):
        try:
            length = int(self.headers.get("Content-Length", 0))
            body = self.rfile.read(length).decode("utf-8") if length else "{}"

            event = {
                "httpMethod": self.command,
                "path": self.path.split("?")[0],
                "body": body,
                "headers": dict(self.headers)
            }

            result = lambda_handler(event, None)

            self.send_response(result.get("statusCode", 200))
            for key, value in result.get("headers", {}).items():
                self.send_header(key, value)

            self.end_headers()
            self.wfile.write(result.get("body", "").encode("utf-8"))

        except Exception as error:
            print("API ERROR:", error, flush=True)
            self.send_error(500, str(error))

    do_GET = handle_request
    do_POST = handle_request
    do_OPTIONS = handle_request

server = ThreadingHTTPServer(("127.0.0.1", 3000), APIHandler)
print("RAAHAT-LITE BACKEND RUNNING: http://127.0.0.1:3000", flush=True)
server.serve_forever()
