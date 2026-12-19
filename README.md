# QuickSlip — Zero-Sleep Production Desktop POS, Website & Edge License Backend

## Projects (`D:\QuickSlip`)
1. `quickslip-desktop/` — **Tauri v2 + Rust + Bundled SQLite (`WAL + synchronous=FULL`)** Windows `.exe` POS App
2. `quickslip-website/` — **Clean Office Marketing & Razorpay Registration Website** (Deploy to **Cloudflare Pages** — ₹0, Zero Sleep)
3. `quickslip-worker/` — **Cloudflare Workers + D1 SQLite Backend** (Deploy to **Cloudflare Workers** — ₹0 Forever, **Zero Sleep**, Persistent Edge SQLite)
4. `quickslip-server/` — Local Node 24 dev server (for offline/local testing on `127.0.0.1:5001`)
5. `.github/workflows/build-quickslip.yml` — **Cloud Windows `.exe` Builder** via GitHub Actions (₹0)

## Zero-Sleep Cloud Deployment (100% Free Forever)
1. **Backend (`quickslip-worker/`):**
   ```powershell
   cd D:\QuickSlip\quickslip-worker
   npx wrangler login
   npx wrangler d1 create quickslip-licenses
   # Paste database_id into wrangler.toml
   npm run db:migrate:remote
   npm run deploy
   ```
2. **Website (`quickslip-website/`):** Connect repo on **Cloudflare Pages** (`Root: quickslip-website`, `Build: npm run build`, `Output: dist`, Env: `VITE_API_URL=<your-worker-url>`).
3. **Desktop `.exe` (`quickslip-desktop/`):** GitHub **Actions** -> **Build QuickSlip Desktop (.exe)** -> **Run workflow** with `license_server_url=<your-worker-url>` -> copy `.exe` release link into `EXE_DOWNLOAD_URL` in `wrangler.toml` and `npm run deploy`!
