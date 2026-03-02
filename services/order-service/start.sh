#!/bin/sh
set -e

echo "Running database migrations..."
bunx drizzle-kit push --force

echo "Starting Order Service..."
exec bun run src/index.ts
