# Deploy wholesale-backend on Ubuntu

## Prepare the host

Install Docker Engine and its Compose plugin using the [Ubuntu installation guide](https://docs.docker.com/engine/install/ubuntu/). Run the following commands in Bash as a deployment user with Docker access. Run VPS commands only after the server owner approves. Set up DNS for the API hostname and allow inbound TCP 80 and 443.

```bash
git clone https://github.com/sandun-sudara-ss8666-mobios-lk/wholesale-backend.git
cd wholesale-backend
git checkout <release-containing-these-files>
ss -ltn 'sport = :3001'
docker compose version
umask 077
cp .env.example .env
chmod 600 .env
${EDITOR:-nano} .env
sudo install -d -o 1000 -g 1000 -m 0750 assets uploads uploads/csv
```

Use an available port 3001 on the VPS. Supply unique random values for the database passwords and each JWT secret, public API/media/return URLs, SMTP settings and credentials for enabled integrations. Store these in your password manager. Replace every applicable placeholder. Keep the API port and database connection settings shown in .env.example for this Compose deployment. MySQL reads its initial passwords when the data volume is first created. Coordinate later password changes with MySQL account changes.

Media and CSV files persist in the checkout's `assets/` and `uploads/` directories. The container writes as UID/GID 1000. When moving existing uploads, preserve their layout and grant this UID write access. Keep the checkout at a stable path across releases.

## First start

For a new, empty database, set `DATABASE_SYNCHRONIZE=true` in .env. For an existing or restored database, set it to `false` before starting the API.

```bash
docker compose config --quiet
docker compose up -d --build --wait db
docker compose exec -T db sh -ec 'MYSQL_PWD="$MYSQL_PASSWORD" mysql -u"$MYSQL_USER" "$MYSQL_DATABASE" -e "SHOW TABLES"'
# For first-start synchronization, confirm SHOW TABLES returned no rows.
docker compose up -d --build --wait api
curl --fail http://127.0.0.1:3001/api/v1
```

After the first healthy start, set `DATABASE_SYNCHRONIZE=false` in .env and apply it with `docker compose up -d --force-recreate --wait api`. Synchronization creates schema from registered entities. It does not record historical migrations or apply their data inserts, additional indexes or foreign keys. Verify the initial LKR exchange-rate row and required database constraints before using the installation. Reconcile migration history before applying future migrations.

On startup the existing seeder creates a super-admin account, external-user account and default SMTP configuration with credentials embedded in the application. Rotate the credentials for those account identities and replace the seeded SMTP configuration before enabling public access. Restrict access to startup logs because the seeder logs created account records.

When importing a legacy installation, restore the reviewed database into an empty recovery target first. Compare its schema and migration ledger with the release and rehearse pending migrations on the copy. Historical migrations include irreversible column changes and retirement of the product type table. Resolve missing history before deployment. MySQL DDL can commit partway through a failed migration. Inspect the schema or recover from backup before retrying.

## Inspect and update

```bash
docker compose ps
docker compose logs --tail=100 api db
docker compose logs -f api
```

For an update use a maintenance window. Record the old release, tag the running image, build the new release, then stop API writes and take the backups below. Run one migration process at a time.

```bash
old_release=$(git rev-parse HEAD)
docker image tag "$(docker inspect --format '{{.Image}}' wholesale-backend-api)" "wholesale-backend-api:$old_release"
git fetch --tags origin
git checkout <new-release>
docker compose config --quiet
docker compose build api
docker compose stop api
# Complete the database and upload backup below before continuing.
# Apply reviewed schema changes for this release after rehearsing on a restored copy.
docker compose up -d --wait --no-build api
curl --fail --retry 15 --retry-connrefused --retry-delay 2 http://127.0.0.1:3001/api/v1
```

## Backup, restore and rollback

Keep encrypted off-host copies of backups and the matching .env. For a coordinated snapshot, stop API writes and run from the checkout. The dump contains business data. Restrict access.

```bash
set -euo pipefail
umask 077
backup="$HOME/wholesale-backups/$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$backup"
docker compose exec -T db sh -ec 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysqldump -uroot --single-transaction --quick --no-tablespaces --set-gtid-purged=OFF --skip-add-drop-table "$MYSQL_DATABASE"' | gzip > "$backup/db.sql.gz"
gzip -t "$backup/db.sql.gz"
sudo tar -czf - assets uploads > "$backup/uploads.tar.gz"
tar -tzf "$backup/uploads.tar.gz" >/dev/null
```

Restore to a new schema in the project's MySQL service, using a unique recovery name. Creation fails if the name already exists. The restore preserves the live database and volume.

```bash
set -euo pipefail
restore_db="wholesale_restore_$(date -u +%Y%m%d%H%M%S)"
docker compose exec -T db sh -ec 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -e "CREATE DATABASE $1"' sh "$restore_db"
gzip -dc "$backup/db.sql.gz" | docker compose exec -T db sh -ec 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -uroot "$1"' sh "$restore_db"
docker compose exec -T db sh -ec 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot "$1" -e "SHOW TABLES"' sh "$restore_db"
mkdir "$backup/restored-files"
sudo tar -xzf "$backup/uploads.tar.gz" -C "$backup/restored-files"
```

For an application-only rollback with a compatible schema, check out the recorded release, restore its image tag, then restart.

```bash
git checkout "$old_release"
docker tag "wholesale-backend-api:$old_release" wholesale-backend-api:latest
docker compose up -d --wait --no-build --no-deps --force-recreate api
```

For an incompatible schema, stop the API first and restore the matching pre-update backup as above. Grant `wholesale_backend_user` access to the verified recovery schema and set the API's `DATABASE_NAME` in .env to that schema. Point the two bind mounts at the recovered directories and grant UID 1000 access. Recreate the API with the saved image and check the endpoint and logs. Keep the original database and files available until recovery is verified.

## Nginx and HTTPS

Install Nginx if needed. Replace `api.example.com` throughout. Save this server block as `/etc/nginx/sites-available/wholesale-backend`.

```nginx
server {
    listen 80;
    server_name api.example.com;
    client_max_body_size 25m;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Enable this site, verify HTTP, then request the certificate. These commands assume the Ubuntu snap installation of Certbot. [Certbot Nginx instructions](https://certbot.eff.org/instructions?ws=nginx&os=snap)

```bash
sudo ln -s /etc/nginx/sites-available/wholesale-backend /etc/nginx/sites-enabled/wholesale-backend
sudo nginx -t && sudo systemctl reload nginx
curl --fail http://api.example.com/api/v1
sudo snap install --classic certbot
sudo /snap/bin/certbot --nginx -d api.example.com --redirect
sudo /snap/bin/certbot renew --dry-run
curl --fail https://api.example.com/api/v1
```
