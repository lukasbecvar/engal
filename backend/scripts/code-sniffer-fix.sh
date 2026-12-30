#!/bin/bash

# run cs fixer
docker compose run --rm php ./vendor/bin/phpcbf
