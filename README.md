# Qumrh — full source backup (private)

Everything needed to rebuild Rewynd on a fresh Windows PC: the app, the website + admin panel (Cloudflare), the build/update tools and the Microsoft Store files.

## Restore on a new PC
1. Install **Node.js LTS** and **Git**.
2. `git clone https://github.com/ISPANOVA/Rewynd-source.git` to the Desktop and rename the folder to `SMRH`.
3. Run **SETUP.bat** once — it installs the packages and downloads the engine files (they are not stored here because they are big and are downloaded again automatically).
4. Then: **UPDATE.bat** (build + install), **SITE.bat** (deploy the site), **PUSH-UPDATE.bat** (put the setup on qumrh.com/dl), **MSIX.bat** / **PUSH-STORE.bat** (Microsoft Store).

## Not in this repo (made again automatically)
`node_modules/`, `dist/` (built installers), `app/bin/`, `app/obs/` (engine binaries), `captest/` (old tests), the old `.msix` file.

`ADMIN-PASSWORD.txt` and `cloud/wrangler.toml` ARE included so nothing is lost — keep this repo **private**.
