FROM oven/bun:canary
WORKDIR /app
COPY package.json bun.lock* ./
RUN bun install
COPY . .
COPY start.sh /app/start.sh
RUN chmod +x /app/start.sh
EXPOSE 3004
CMD ["/app/start.sh"]
