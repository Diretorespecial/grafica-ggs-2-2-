# Atualiza data/catalogo.json e img/produtos/ com os precos e fotos do site oficial.
# Os precos de data/tabela.json valem por cima e nao sao alterados aqui.
# Uso: powershell -ExecutionPolicy Bypass -File ferramentas\atualizar-catalogo.ps1
param([string]$Repo = (Split-Path $PSScriptRoot -Parent))
$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Add-Type -AssemblyName System.Web

$base = "https://www.graficaggs.com.br"
$imgDir = Join-Path $Repo "img\produtos"
$dataDir = Join-Path $Repo "data"
New-Item -ItemType Directory -Force $imgDir, $dataDir | Out-Null

function Get-Utf8Json($url) {
  $r = Invoke-WebRequest -UseBasicParsing -Uri $url
  [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray()) | ConvertFrom-Json
}
function Clean($html) {
  $t = [regex]::Replace([string]$html, "<[^>]+>", " ")
  $t = [System.Web.HttpUtility]::HtmlDecode($t)
  ([regex]::Replace($t, "\s+", " ")).Trim()
}

$all = @()
foreach ($page in 1..5) {
  $batch = Get-Utf8Json "$base/wp-json/wc/store/products?per_page=100&page=$page"
  if (-not $batch -or $batch.Count -eq 0) { break }
  $all += $batch
  if ($batch.Count -lt 100) { break }
}
if ($all.Count -eq 0) { throw "O site nao devolveu produtos; o catalogo atual foi mantido." }

$produtos = @()
foreach ($p in $all) {
  $foto = $null
  $src = $p.images | Select-Object -First 1 | ForEach-Object { $_.thumbnail }
  if ($src -and $src.StartsWith("$base/wp-content/uploads/")) {
    try {
      $b = (Invoke-WebRequest -UseBasicParsing -Uri $src).RawContentStream.ToArray()
      $ext = $null
      if ($b.Length -gt 4 -and $b[0] -eq 0xFF -and $b[1] -eq 0xD8) { $ext = "jpg" }
      elseif ($b.Length -gt 4 -and $b[0] -eq 0x89 -and $b[1] -eq 0x50) { $ext = "png" }
      if ($ext -and $b.Length -lt 600KB) {
        $nome = "{0}.{1}" -f [int]$p.id, $ext
        [IO.File]::WriteAllBytes((Join-Path $imgDir $nome), $b)
        $foto = "img/produtos/$nome"
      }
    } catch { Write-Host "falha na foto do produto $($p.id): $($_.Exception.Message)" }
  }

  $detalhes = @()
  foreach ($m in [regex]::Matches([string]$p.short_description, "(?s)<li[^>]*>(.*?)</li>")) {
    $d = Clean $m.Groups[1].Value
    if ($d) { $detalhes += $d }
  }
  if ($detalhes.Count -eq 0) { $d = Clean $p.short_description; if ($d) { $detalhes += $d } }

  $produtos += [ordered]@{
    id         = [int]$p.id
    nome       = Clean $p.name
    preco      = [int]$p.prices.price
    foto       = $foto
    categorias = @($p.categories | ForEach-Object { $_.slug })
    detalhes   = @($detalhes)
  }
}

$categorias = [ordered]@{}
foreach ($p in $all) { foreach ($c in $p.categories) { $categorias[$c.slug] = Clean $c.name } }

$catalogo = [ordered]@{
  fonte      = $base
  copiadoEm  = (Get-Date -Format "yyyy-MM-dd")
  categorias = $categorias
  produtos   = @($produtos)
}
$json = $catalogo | ConvertTo-Json -Depth 6 -Compress
[IO.File]::WriteAllText((Join-Path $dataDir "catalogo.json"), $json, (New-Object Text.UTF8Encoding($false)))
"Pronto: $($produtos.Count) produtos atualizados."
