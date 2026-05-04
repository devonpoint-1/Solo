#!/bin/bash
# ============================================================
#  so-lo-chat — One-Click Deploy Script
#  Usage: chmod +x deploy.sh && ./deploy.sh
# ============================================================
set -e

GREEN='\033[0;32m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; NC='\033[0m'
log()  { echo -e "${GREEN}[✓]${NC} $1"; }
warn() { echo -e "${YELLOW}[!]${NC} $1"; }
err()  { echo -e "${RED}[✗]${NC} $1"; exit 1; }

echo ""
echo "  ╔═══════════════════════════════╗"
echo "  ║     so-lo-chat Deploy v1.0    ║"
echo "  ╚═══════════════════════════════╝"
echo ""

# Check Node.js
command -v node >/dev/null 2>&1 || err "Node.js not installed. Install Node.js 18+"
NODE_VER=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
[ "$NODE_VER" -lt 18 ] && err "Node.js 18+ required (found $(node -v))"
log "Node.js $(node -v) ✓"

# Check npm
command -v npm >/dev/null 2>&1 || err "npm not installed"
log "npm $(npm -v) ✓"

# Setup .env
if [ ! -f backend/.env ]; then
  cp backend/.env.example backend/.env
  SECRET=$(node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")
  sed -i "s/change-this-to-a-long-random-secret-minimum-32-chars/$SECRET/" backend/.env
  warn "Created backend/.env — Edit it with your domain and settings"
else
  log ".env already exists"
fi

# Install dependencies
log "Installing backend dependencies..."
cd backend && npm install --production && cd ..

# Create directories
mkdir -p data uploads logs
log "Created data, uploads, logs directories"

# Initialize database & seed
log "Initializing database..."
node -e "require('./backend/src/db/database')" 2>/dev/null && log "Database tables created"
node backend/src/db/seed.js && log "Demo data seeded"

# Copy frontend
if [ -f so-lo-chat.html ]; then
  mkdir -p frontend
  cp so-lo-chat.html frontend/index.html
  log "Frontend copied"
fi

# Install PM2 if not available
if ! command -v pm2 >/dev/null 2>&1; then
  warn "Installing PM2 process manager..."
  npm install -g pm2
fi

# Stop existing instance
pm2 stop solo-chat 2>/dev/null || true
pm2 delete solo-chat 2>/dev/null || true

# Start with PM2
pm2 start backend/src/server.js \
  --name "solo-chat" \
  --log "./logs/app.log" \
  --error "./logs/error.log" \
  --time \
  --max-memory-restart 512M \
  --env production

pm2 save
pm2 startup 2>/dev/null || warn "Run 'pm2 startup' manually to enable auto-start on reboot"

echo ""
echo -e "${GREEN}═══════════════════════════════════════${NC}"
echo -e "${GREEN}  ✅ so-lo-chat deployed successfully!${NC}"
echo -e "${GREEN}═══════════════════════════════════════${NC}"
echo ""
echo "  🌐 App:    http://localhost:3001"
echo "  📊 Status: pm2 status"
echo "  📋 Logs:   pm2 logs solo-chat"
echo "  🔄 Restart: pm2 restart solo-chat"
echo ""
echo "  Default accounts (password = username + '123'):"
echo "  ahmed/ahmed123 | sara/sara123 | admin/admin123"
echo ""
