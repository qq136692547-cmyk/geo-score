FROM node:22-alpine

WORKDIR /app

COPY package.json ./
COPY bin ./bin
COPY src/lib ./src/lib

USER node

ENTRYPOINT ["node", "bin/geoscore-mcp.mjs"]
