FROM node:24-bookworm-slim
WORKDIR /app

COPY package.json ./
COPY src/ ./src/
COPY dist/ ./dist/
COPY db/ ./db/
COPY scripts/ ./scripts/

ENV HOST=0.0.0.0 PORT=8080 DATA_DIR=/data
VOLUME ["/data"]
EXPOSE 8080

CMD ["node", "scripts/presentation-start.mjs"]
