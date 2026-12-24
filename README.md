# Stok Atölye

Local-first Turkish inventory workbench for small shops. Track whole-unit stock receipts and issues, view reorder thresholds, filter catalog entries, inspect the latest 100 movements, export CSV and restore a validated JSON backup.

![Actual browser dashboard with synthetic example data](docs/dashboard.png)

## Product walkthrough

![Recorded application workflow with synthetic data](docs/demo.gif)

Stock movements, low-stock filter and replenishment planning. The animation is assembled from actual browser screenshots, using only synthetic example data.

[Watch the MP4 version](docs/demo.mp4) ? [View the detail screenshot](docs/replenishment.png)

Reproduce the media locally with Playwright, Chromium and FFmpeg:

    python tools/record_demo.py


## Run

Serve the directory locally with Python 3:

    python -m http.server 8785 --bind 127.0.0.1

Open http://127.0.0.1:8785/ in a browser. For tests:

    node --test tests/stock.test.cjs
    python tools/test_browser.py

Browser tests require Playwright and Chromium (or installed Chrome). The application itself requires no packages, external network access, account or database after loading.

## Model and limitations

Movements are applied in recording order; dates are descriptive, not a backdated reconciliation mechanism. Balances cannot become negative. SKU values are unique case-insensitively. Up to 500 products and 10,000 movements, with a 2.5-million-character serialized ledger limit. Whole units only. CSV reflects the full catalog; JSON includes complete movement history. Formula-like exported strings are prefixed with an apostrophe. Local storage is unencrypted, tied to the browser origin and can be cleared. Single-tab usage only; the check for other-tab changes is not a transactional lock. Back up regularly. No accounting, valuation, taxes, barcode scanning, multiuser synchronization or real-world business validation.

## Türkçe

Küçük işletmeler için yerel stok takip aracı. Giriş/çıkış, minimum stok uyarısı, arama, JSON yedekleme ve CSV aktarımı. Tarihler bilgi amaçlıdır; hareketler kayıt sırasına göre işlenir. Tüm bilgiler tarayıcıda şifresiz saklanır. Tek sekmede kullanın ve düzenli yedek alın. İlk deneysel sürümdür; muhasebe yazılımı değildir.

MIT license.

### Additional analysis

Replenishment: the optional 1x, 2x or 3x minimum-stock target generates a non-mutating shortage list. It never orders stock. Targets are capped at the supported quantity limit.

### Render static hosting

The optional render.yaml declares a static site, with the same security headers as Vercel and the portable Cloudflare bundle. Run node --test tests/build-web.test.mjs to verify the bundle and header parity. Only web-dist is published. Render static sites have included bandwidth and build-minute limits; check current workspace quotas before deployment. The Blueprint is not applied or platform-validated here. Reference: https://render.com/docs/blueprint-spec.md

### Stocktake reconciliation

Select a product, review its ordered movement history and enter the physically counted quantity with a reason. The difference becomes one ordinary compensating receipt or issue, dated using the movement date. An unchanged count creates no event. Prior records remain intact. This is a local reconciliation convenience, not a tamper-proof audit log. Backups remain schema 1.

### Inventory operations console

The live health distribution partitions SKUs into empty, critical (positive quantity at or below minimum), and healthy. The selected product's step chart reconstructs balances in recorded order, including the minimum threshold. It describes history, not a demand forecast. Navigation links reach catalog, stocktake, replenishment and journal; reduced-motion preferences are respected.

### Batch receiving and dispatch

Paste up to 200 SKU;in/out;quantity rows (semicolon or tab separated), set the recording date, review each before/after balance, then commit the entire batch in one local-storage write. Invalid or stale previews cannot commit. Rows apply in supplied order, including intermediate stock limits. Catalog name and minimum can also be edited without changing the SKU or previous events. No warehouse integration or concurrent-user transaction guarantee. [Batch preview](docs/batch-preview.png).
