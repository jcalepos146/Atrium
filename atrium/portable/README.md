# Atrium public launcher

Place the public staged build in a regular folder named `site` beside
`Atrium.exe`. Use the contents of the standalone artifact, including
`site/index.html` and `site/data/catalog.json`. Keep personal kits, notes,
and imported books outside this directory. The server exposes all files
under `site` to local processes.

Double-click the executable or run `.\Atrium.exe launch` in PowerShell.
Keep the console open while reading. If the browser doesn't open, visit
<http://127.0.0.1:8765/>. Use `launch --no-browser` for a manual launch.
Press Ctrl+C to stop. A busy port stops startup so the browser origin
remains consistent for saved reading progress. Use the same browser profile
to keep your notes available. External sources still require a connection.

## Build from this directory

Use Go 1.24 or newer. The launcher uses only the standard library.
Build in a checkout and copy the executable beside the staged site.

```powershell
go test ./...
go build -buildvcs=false -trimpath -o Atrium.exe .
```

This launcher serves the public library in a browser. The separate personal
desktop kit supplies private project imports and additional local services.
