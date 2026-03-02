#!/bin/sh
set -e

echo "Running database migrations..."
bunx drizzle-kit push --force

echo "Starting Notification Service..."
exec bun run src/index.ts
