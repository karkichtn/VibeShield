# VibeShield Backend Container
# Installs Node.js 24 LTS (includes built-in node:sqlite) + Semgrep Community Edition CLI in an isolated non-root runtime.

FROM node:24-bookworm-slim

ENV NODE_ENV=production \
    PYTHONUNBUFFERED=1 \
    SEMGREP_SEND_METRICS=off \
    SEMGREP_ENABLE_VERSION_CHECK=0 \
    PORT=5001

# Install Python & Semgrep CLI (isolated via pip in a dedicated virtualenv)
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-venv \
    ca-certificates \
  && python3 -m venv /opt/semgrep-venv \
  && /opt/semgrep-venv/bin/pip install --no-cache-dir --upgrade pip semgrep \
  && ln -s /opt/semgrep-venv/bin/semgrep /usr/local/bin/semgrep \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY src ./src
COPY rules ./rules

# Run as non-root user
RUN useradd --create-home --shell /bin/false vibeshield \
  && chown -R vibeshield:vibeshield /app
USER vibeshield

EXPOSE 5001

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 5001) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "src/index.js"]
