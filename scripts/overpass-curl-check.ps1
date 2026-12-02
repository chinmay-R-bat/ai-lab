param(
    [string]$Endpoint = 'https://overpass-api.de/api/interpreter'
)

# Temporary one-shot curl comparison. Uses curl's normal Windows proxy
# configuration; intentionally does not set --proxy/--noproxy or enable verbose output.
$ErrorActionPreference = 'Stop'
$endpointUri = $null
if (-not [Uri]::TryCreate($Endpoint, [UriKind]::Absolute, [ref]$endpointUri) -or
    $endpointUri.Scheme -ne 'https' -or $endpointUri.UserInfo -or $endpointUri.Query -or $endpointUri.Fragment) {
    throw 'Endpoint must be HTTPS and must not contain credentials, query parameters, or a fragment.'
}
$endpoint = $endpointUri.AbsoluteUri
$query = '[out:json][timeout:5];node(1);out ids;'
$writeOut = '%{http_code}|%{time_starttransfer}|%{time_total}|%{content_type}|%header{server}|%header{via}|%header{x-request-id}|%header{x-correlation-id}|%header{cf-ray}|%header{x-cache}|%header{x-served-by}'

function ConvertTo-SafeHeaderValue([string]$Value) {
    $safe = $Value -replace '[\x00-\x1F\x7F]', ' '
    $safe = $safe -replace '(?i)(authorization|api[_\s-]*key|access[_\s-]*token|password|cookie|secret)\s*[:=]\s*[^\s,;}]+', '$1=[redacted]'
    $safe = $safe -replace '\b\d{1,3}(?:\.\d{1,3}){3}\b', '[ip]'
    $safe = $safe -replace '\s+', ' '
    return $safe.Trim().Substring(0, [Math]::Min(120, $safe.Trim().Length))
}

$curlArgs = @(
    '--silent',
    '--output', 'NUL',
    '--max-time', '8',
    '--request', 'POST',
    '--header', 'Accept: application/json',
    '--user-agent', 'Wayfinder/0.1.0 (local travel-planning prototype)',
    '--data-urlencode', "data=$query",
    '--write-out', $writeOut,
    $endpoint
)

# Capture only curl's structured write-out fields. Suppress raw stderr so a
# proxy URL or transport error message cannot reveal proxy credentials.
$raw = @(& curl.exe @curlArgs 2>$null)
$curlExitCode = $LASTEXITCODE
$line = ($raw -join '')
$fields = $line -split '\|', 11
$headerNames = @('server', 'via', 'x-request-id', 'x-correlation-id', 'cf-ray', 'x-cache', 'x-served-by')
$headers = [ordered]@{}
for ($index = 0; $index -lt $headerNames.Count; $index++) {
    $value = if ($fields.Count -gt (4 + $index)) { [string]$fields[4 + $index] } else { '' }
    if (-not [string]::IsNullOrWhiteSpace($value)) {
        $headers[$headerNames[$index]] = ConvertTo-SafeHeaderValue $value
    }
}

$status = $null
$ttfb = $null
$duration = $null
$contentType = $null
if ($fields.Count -ge 4) {
    if ($fields[0] -match '^\d{3}$') { $status = [int]$fields[0] }
    if ($fields[1] -match '^\d+(\.\d+)?$') { $ttfb = [double]$fields[1] }
    if ($fields[2] -match '^\d+(\.\d+)?$') { $duration = [double]$fields[2] }
    if (-not [string]::IsNullOrWhiteSpace($fields[3])) { $contentType = ConvertTo-SafeHeaderValue $fields[3] }
}

[pscustomobject]@{
    endpointHostname = $endpointUri.DnsSafeHost
    httpStatus = $status
    timeToFirstByteSeconds = $ttfb
    totalDurationSeconds = $duration
    contentType = $contentType
    responseHeaders = $headers
    curlExitCode = $curlExitCode
} | ConvertTo-Json -Depth 4 -Compress | Write-Output
