FROM node:22-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY server.mjs check-range.mjs ./
ENV NODE_ENV=production
EXPOSE 8095 8096
CMD ["npm","start"]
