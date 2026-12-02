"""websockify + noVNC web root with cache headers that never serve stale noVNC files.

Selenium 3 (this sidecar) and Selenium 4 (built-in noVNC) both use http://127.0.0.1:7900/.
Browsers cache vnc.html / app/ui.js per origin, so switching majors can leave a mismatched
ui.js behind ("Cannot read properties of null (reading 'addEventListener')").
no-store plus Clear-Site-Data on the page itself drops that leftover once.
"""
import sys

from websockify import websocketproxy, websockifyserver

_handler = websockifyserver.WebSockifyRequestHandler
_end_headers = _handler.end_headers


def end_headers(self):
    self.send_header("Cache-Control", "no-store")
    path = self.path.split("?", 1)[0]
    if path == "/" or path.endswith(".html"):
        self.send_header("Clear-Site-Data", '"cache"')
    _end_headers(self)


_handler.end_headers = end_headers

if __name__ == "__main__":
    sys.argv = ["websockify", "--web=/usr/share/novnc", "8080", "selenium:5900"]
    websocketproxy.websockify_init()
