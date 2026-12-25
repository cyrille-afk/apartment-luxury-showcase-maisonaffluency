import monogram from "@/assets/studio-monogram-a.png.asset.json";

export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Maison Affluency</title>
    <meta name="robots" content="noindex, follow" />
    <meta http-equiv="refresh" content="30" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      body { background: #fafafa; display: grid; place-items: center; min-height: 100vh; margin: 0; }
      img { width: 96px; height: 96px; object-fit: contain; animation: spin 2.5s linear infinite; }
      @keyframes spin { to { transform: rotate(360deg); } }
      @media (prefers-reduced-motion: reduce) { img { animation-duration: 6s; } }
    </style>
  </head>
  <body>
    <div aria-busy="true" role="status" aria-label="Loading page">
      <img src="${monogram.url}" alt="" aria-hidden="true" width="96" height="96" />
    </div>
    <script>window.addEventListener("online", function () { location.reload(); });</script>
  </body>
</html>`;
}
