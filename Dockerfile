FROM node:24-bookworm-slim

WORKDIR /app

# Explicit source-only copies: never bake SQLite, credentials or uploads into an image.
COPY package.json ./
COPY src/ ./src/
COPY dist/ ./dist/
COPY db/ ./db/
COPY scripts/ ./scripts/

# This is a public presentation with synthetic data and simulated payments.
# PUBLIC_ORIGIN must be set to the exact HTTPS address in the hosting dashboard.
ENV APP_MODE=presentation \
    NODE_ENV=development \
    HOST=0.0.0.0 \
    PORT=8080 \
    DATA_DIR=/data

# Select this SAME kept folder on Blitz before the first successful startup.
VOLUME ["/data"]
EXPOSE 8080

CMD ["node", "scripts/presentation-start.mjs"]
