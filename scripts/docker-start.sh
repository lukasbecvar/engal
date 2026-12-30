#!/bin/bash

# stop on first error
set -e

# run from project root
cd "$(dirname "$0")/.."

# files created in containers belong to current user
export HOST_UID="$(id -u)"
export HOST_GID="$(id -g)"

# build docker containers
docker compose build

# install & build assets
sh scripts/install.sh

# create & migrate database
sh scripts/migrate-database.sh

# start docker containers
docker compose up
