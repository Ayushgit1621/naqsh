import base64
import json
from http.server import HTTPServer, SimpleHTTPRequestHandler
from engine import convert_image_to_code, DEFAULT_RAMP


class StudioHandler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript",
        ".mjs": "application/javascript",
        ".css": "text/css",
    }

    def do_POST(self):
        if self.path != "/api/convert":
            self.send_error(404, "Endpoint not found")
            return

        try:
            content_length = int(self.headers.get("Content-Length", 0))
            raw_body = self.rfile.read(content_length)
            payload = json.loads(raw_body.decode("utf-8"))

            image_data_url = payload.get("image", "")
            image_b64 = image_data_url.split(",", 1)[1] if "," in image_data_url else image_data_url
            image_bytes = base64.b64decode(image_b64)

            result = convert_image_to_code(
                image_bytes,
                cols=int(payload.get("cols", 180)),
                contrast=float(payload.get("contrast", 1.15)),
                saturation=float(payload.get("saturation", 1.15)),
                ramp=payload.get("ramp") or DEFAULT_RAMP,
            )

            response_bytes = json.dumps(result).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(response_bytes)))
            self.end_headers()
            self.wfile.write(response_bytes)

        except Exception as exc:
            error_bytes = json.dumps({"error": str(exc)}).encode("utf-8")
            self.send_response(500)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(error_bytes)))
            self.end_headers()
            self.wfile.write(error_bytes)


if __name__ == "__main__":
    host = "127.0.0.1"
    port = 8000
    print(f"NAQSH Studio running at http://{host}:{port}")
    print("Press Ctrl+C in this terminal to stop the server.")
    HTTPServer((host, port), StudioHandler).serve_forever()
