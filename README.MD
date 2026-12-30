# Engal
Self-hosted encrypted media cloud storage.

## Preview
![Engal](.github/assets/preview.png)

## Backend API
Engal backend is a REST API built with the Symfony framework. When running in the dev environment, you can use NelmioApiDoc for documentation and testing the API at the route `/api/doc`. The API is used for getting and uploading media files, creating galleries and accessing them. User login is based on JWT tokens through LexikJWT and Symfony Security Bundle.

## Frontend
The frontend is a React app (built with Vite) that communicates with the REST API configured during the initialization of the application.
- `npm start` runs the development server, `npm run build` creates production files in `frontend/build` and `npm test` runs the tests.

## Installation
Only Docker with the Compose plugin (`docker compose`) is needed. This command installs dependencies, creates the database and starts everything:
```sh
bash scripts/docker-start.sh
```
- Frontend: http://localhost, API: http://localhost:1337 (enter this address in the first setup)
- Next time `docker compose up -d` is enough, `docker compose down` stops it.
- Containers run under user id 1000. With another id use the start script or set `HOST_UID` and `HOST_GID`.

### Object storage (MinIO)
- Docker Compose ships a MinIO service (S3 compatible, image from Chainguard because the official one is no longer available) plus a helper that provisions buckets `engal-media` and `engal-media-test`.
- Backend storage is configured through `backend/.env.*` (`S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_USE_PATH_STYLE`). Defaults target the local MinIO service.
- MinIO Encryption key is configurable with `MINIO_KMS_SECRET_KEY` in docker-compose.yml.
- MinIO web console is available on http://localhost:9001 (default creds: `engal` / `engalsecret`).

### Production settings
- Replace all default secrets (`APP_SECRET`, `JWT_PASSPHRASE`, `STORAGE_ENCRYPTION_KEY`, S3 and database passwords). `STORAGE_ENCRYPTION_KEY` must not be changed later, stored names would not be readable.
- Set `ALLOWED_ORIGINS` to the frontend address and `SSL_ONLY=true`.
- If the API runs behind a reverse proxy, set its address in `TRUSTED_PROXIES`. Otherwise all visitors have the ip of the proxy, which also breaks the login and registration limits.

### Update from older version
```sh
cd backend
composer update                                  # new dependency symfony/rate-limiter
php bin/console doctrine:migrations:migrate
php bin/console app:names:unescape --dry-run     # shows count of names stored with html entities (&amp;)
php bin/console app:names:unescape               # repairs them
```
In `frontend` delete `node_modules` with `package-lock.json` and run `npm install`.

Passwords with characters `& < > " '` set in older versions were stored escaped, their owners must type them escaped (`&amp;`) or get a new password.

## License
The project is open-sourced software licensed under the [MIT license](https://github.com/lukasbecvar/engal/blob/main/LICENSE).
