# World Coins Website

A lightweight website to explore:

- Coins
- Bills
- Mints

Flow:

1. Choose `Coins`, `Bills`, or `Mints`.
2. Use the world-map style nation grid and draggable timeline year slider.
3. Click an active nation.
4. Select a denomination or mint.
5. Pick a design series (example: Nickel -> Buffalo Nickel) to view:
   - years minted
   - known errors
   - other varieties

## Run Locally

No dependencies are required.

From this folder:

```bash
python3 -m http.server 8080
```

Then open:

`http://localhost:8080`

## Host on GitHub Pages (free)

1. Create a **new public** repository on GitHub (any name, e.g. `world-coins-website`). Do not add a README or `.gitignore` in the wizard if you want a clean import.
2. In this project folder, connect and push (replace `YOUR_USER` and `YOUR_REPO`):

   ```bash
   git init -b main
   git add .
   git commit -m "Initial commit: World Coins static site"
   git remote add origin https://github.com/YOUR_USER/YOUR_REPO.git
   git push -u origin main
   ```

3. On GitHub: **Settings → Pages → Build and deployment**. Under **Source**, choose **GitHub Actions** (not “Deploy from a branch”).
4. Open the **Actions** tab; the **Deploy to GitHub Pages** workflow should run on `main` and publish the site. When it finishes, Pages shows the live URL (usually `https://YOUR_USER.github.io/YOUR_REPO/`).

Pushes to `main` redeploy automatically. The workflow only uploads static assets (not `.git` or workflow metadata).
