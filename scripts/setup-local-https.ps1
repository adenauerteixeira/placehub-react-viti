param([string]$IpAddress = '192.168.1.2')

$ErrorActionPreference = 'Stop'
$ip = [System.Net.IPAddress]::Parse($IpAddress)
if ($ip.AddressFamily -ne [System.Net.Sockets.AddressFamily]::InterNetwork) {
    throw 'Informe um endereço IPv4.'
}
$openssl = (Get-Command openssl.exe -ErrorAction Stop).Source
$opensslConfig = Join-Path $PSScriptRoot 'openssl-local.cnf'
$directory = Join-Path $env:LOCALAPPDATA 'PlaceHub\https'
New-Item -ItemType Directory -Path $directory -Force | Out-Null
$ca = Join-Path $directory 'placehub-local-ca.crt'
$caKey = Join-Path $directory 'placehub-local-ca.key'
$cert = Join-Path $directory 'server.crt'
$key = Join-Path $directory 'server.key'
$csr = Join-Path $directory 'server.csr'
$extensions = Join-Path $directory 'server-extensions.cnf'

function Invoke-LocalOpenSsl {
    param([string[]]$Arguments)
    & $openssl @Arguments
    if ($LASTEXITCODE -ne 0) { throw "OpenSSL falhou com código $LASTEXITCODE." }
}

if ((Test-Path -LiteralPath $ca) -ne (Test-Path -LiteralPath $caKey)) {
    throw 'A autoridade local está incompleta. Verifique a pasta de certificados.'
}
if (!(Test-Path -LiteralPath $ca)) {
    Invoke-LocalOpenSsl @('req','-config',$opensslConfig,'-x509','-newkey','rsa:3072','-sha256','-days','365','-nodes',
        '-keyout',$caKey,'-out',$ca,'-subj','/CN=PlaceHub Local CA',
        '-addext','basicConstraints=critical,CA:TRUE','-addext','keyUsage=critical,keyCertSign,cRLSign')
}
if ((Test-Path -LiteralPath $cert) -or (Test-Path -LiteralPath $key)) {
    throw "Certificado de servidor já existe em $directory. Preserve-o ou renomeie os arquivos server.crt e server.key antes de gerar outro."
}
@"
basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
subjectAltName=IP:$IpAddress,IP:127.0.0.1,DNS:localhost,DNS:app.localhost,DNS:casah.localhost
"@ | Set-Content -Encoding ascii -LiteralPath $extensions
Invoke-LocalOpenSsl @('req','-config',$opensslConfig,'-new','-newkey','rsa:2048','-nodes','-keyout',$key,'-out',$csr,'-subj',"/CN=$IpAddress")
Invoke-LocalOpenSsl @('x509','-req','-in',$csr,'-CA',$ca,'-CAkey',$caKey,'-CAcreateserial',
    '-out',$cert,'-days','90','-sha256','-extfile',$extensions)
Invoke-LocalOpenSsl @('verify','-CAfile',$ca,'-verify_ip',$IpAddress,$cert)
Write-Output "Certificado público da autoridade: $ca"
Write-Output 'Transfira somente o arquivo .crt da autoridade ao celular por canal confiável. Nunca compartilhe arquivos .key.'
