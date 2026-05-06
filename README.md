# World Coins Website

A lightweight website to explore:

- Coins
- Bills
- Mints

Flow:

1. Choose `Coins`, `Bills`, `Gold`, `Silver`, or `Mints` on the home screen (`Gold` / `Silver` open the coins map with a metal filter). Open **Credits** (bottom-right on home) for attribution and a publishing checklist.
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

Avoid opening `index.html` as a `file://` URL from Finder or Explorer: some browsers limit scripts and fetches, which can look like the site “won’t connect.” Use the local server command above instead.

### Error code -102 (“This site can’t be reached” on localhost)

In Chrome and other Chromium browsers, **-102** means **`ERR_CONNECTION_REFUSED`**: the browser tried to open `http://localhost:…` (or `127.0.0.1`) but **nothing is accepting connections on that port**. That is not a bug in the HTML—it means the local web server is not running, was closed, or you’re using the **wrong port** (for example the address bar says `:8080` but the server was started on another port).

Do this:

1. Open a terminal and `cd` into this project folder.
2. Run `python3 -m http.server 8080` **and leave that terminal open**, or run `./serve.sh` (same thing).
3. In the browser, open exactly **`http://127.0.0.1:8080`** or **`http://localhost:8080`**.

If you use Cursor’s Simple Browser or Live Preview, point it at the same URL **after** the server is running. Starting the server only in another machine or container won’t work unless you forward the port.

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
