FROM node:20-alpine
RUN apk add --no-cache python3 make g++ sqlite
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
RUN mkdir -p data uploads/audio uploads/artwork uploads/posts
EXPOSE 4000
CMD ["node", "server.js"]
