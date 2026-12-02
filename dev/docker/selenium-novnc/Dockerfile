# noVNC web client for the Selenium 3 debug image (x11vnc on selenium:5900).
# Selenium 4 serves noVNC itself on 7900, so this sidecar is only used for major 3.
FROM debian:bookworm-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends novnc websockify \
    && rm -rf /var/lib/apt/lists/*

EXPOSE 8080

# serve.py: websockify + noVNC web root with no-store headers (see file header).
COPY serve.py /serve.py

# Proxies the browser (WebSocket) to the VNC server of the hub container on znuny-network.
CMD ["python3", "/serve.py"]
