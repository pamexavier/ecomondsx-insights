FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY microservico-horizonte-dsm.js ./

EXPOSE 3000

CMD ["node", "microservico-horizonte-dsm.js"]