FROM node:24-bookworm-slim

WORKDIR /app

# Explicit source-only copies: never bake SQLite, credentials or uploads into an image.
COPY package.json ./
COPY src/ ./src/
COPY dist/ ./dist/
COPY db/ ./db/
COPY scripts/ ./scripts/

# Public presentation only; set PUBLIC_ORIGIN in the Blitz dashboard.
ENV APP_MODE=presentation \
    NODE_ENV=development \
    HOST=0.0.0.0 \
    PORT=8080 \
    DATA_DIR=/data

# Preserve this same kept folder on every restart and deployment.
VOLUME ["/data"]
EXPOSE 8080

CMD ["node", "scripts/presentation-start.mjs"]
