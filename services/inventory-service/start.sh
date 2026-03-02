#!/bin/sh
set -e

echo "Running database migrations..."
bunx drizzle-kit push --force

echo "Running seed data..."
bun run src/db/seed.ts

echo "Starting Inventory Service..."
exec bun run src/index.ts
