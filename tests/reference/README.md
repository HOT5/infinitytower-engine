# T001 reference replay

Run from the engine root in PowerShell with Node 24.14.0. Set $legacy to the local game repository. The archive reads committed objects only. Use npm ci without --offline if the public packages are uncached.

```powershell
$legacy = "$HOME/orca/infinitytower"
$pin = (Get-Content tests/reference/manifest.json -Raw | ConvertFrom-Json).commit
$s = New-Item -ItemType Directory (Join-Path $env:TEMP (New-Guid).Guid)
git -C $legacy archive -o "$s/code.tar" $pin src/engine src/lib src/content tests/unit/steam package.json package-lock.json
tar -xf "$s/code.tar" -C $s
Copy-Item tests/reference/capture.mjs "$s/capture.test.mjs"
Copy-Item tests/reference/wood.json $s
Push-Location $s
npm.cmd ci --offline --ignore-scripts --no-audit --no-fund
node_modules/.bin/vitest.cmd run manual.test.ts hand-drops.test.ts legacy.test.ts
1..2 | ForEach-Object {
  node_modules/.bin/vitest.cmd run capture.test.mjs
  if ($LASTEXITCODE) { throw "Replay failed in $s" }
  (Get-FileHash actual.json).Hash
}
Pop-Location
```

The first run without wood.json failed at the missing expectation after writing actual.json. That output became the fixture. Both independent regenerations matched it byte for byte. All 56 baseline tests passed.

The 60-second gap produced no retroactive stock. Direct migration matched resumeSteamSave. The original synthetic string retains housing and worker fields absent from the migrated legacy projection. Both profiles gained one wood per command without blocks, RNG draws, elapsed ticks or counter changes. Each same-time v30 reload matched the full serialized Steam state. This checks legacy behavior only. T002 adds the differential tests and T003 supplies the replacement.
