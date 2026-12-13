#!/usr/bin/env bash
# Run ONCE on a fresh Ubuntu 24.04 EC2 instance:  sudo bash setup-server.sh <domain> <deploy-user>
# Example: sudo bash setup-server.sh app.example.com ubuntu
set -euo pipefail
DOMAIN="${1:?domain or server IP}"
DEPLOY_USER="${2:-ubuntu}"

apt-get update
apt-get install -y nginx rsync certbot python3-certbot-nginx

install -d -o "$DEPLOY_USER" -g "$DEPLOY_USER" /var/www/spences

sed "s/app.example.com/$DOMAIN/" "$(dirname "$0")/nginx-spences.conf" > /etc/nginx/sites-available/spences
ln -sf /etc/nginx/sites-available/spences /etc/nginx/sites-enabled/spences
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

echo "Done. Run the GitHub pipeline, then (with a real domain) run:  sudo certbot --nginx -d $DOMAIN"
