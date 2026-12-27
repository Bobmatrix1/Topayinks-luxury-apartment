$ErrorActionPreference = 'Stop'
$dest = 'C:\projects\topayinks\frontend\public\images'
New-Item -ItemType Directory -Force -Path $dest | Out-Null

$images = [ordered]@{
  'hero'              = 'photo-1600585154340-be6161a56a0c'
  'exterior'          = 'photo-1545324418-cc1a3fa10c00'
  'room-one-a'        = 'photo-1600566753190-17f0baa2a6c3'
  'room-one-b'        = 'photo-1616594039964-ae9021a400a0'
  'room-one-c'        = 'photo-1600489000022-c2086d79f9d4'
  'room-one-d'        = 'photo-1522708323590-d24dbb6b0267'
  'room-two-a'        = 'photo-1600607687939-ce8a6c25118c'
  'room-two-b'        = 'photo-1615874959474-d609969a20ed'
  'room-two-c'        = 'photo-1556911220-bff31c812dba'
  'room-two-d'        = 'photo-1600210492486-724fe5c67fb0'
  'living-a'          = 'photo-1616486338812-3dadae4b4ace'
  'living-b'          = 'photo-1493809842364-78817add7ffb'
  'bedroom-a'         = 'photo-1590490360182-c33d57733427'
  'bedroom-b'         = 'photo-1582719478250-c89cae4dc85b'
  'bathroom'          = 'photo-1620626011761-996317b8d101'
  'amenities-pool'    = 'photo-1571896349842-33c89424de2d'
  'amenities-gym'     = 'photo-1534438327276-14e5300c3a48'
  'experience-lounge' = 'photo-1540541338287-41700207dee6'
  'experience-detail' = 'photo-1618221195710-dd6b41faaea6'
  'kitchen'           = 'photo-1600585154526-990dced4db0d'
}

foreach ($entry in $images.GetEnumerator()) {
  $name = $entry.Key
  $id = $entry.Value
  $w = if ($name -eq 'hero') { 2000 } else { 1400 }
  $url = "https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=82"
  $file = Join-Path $dest "$name.jpg"
  try {
    Invoke-WebRequest -Uri $url -OutFile $file -TimeoutSec 45
    $size = (Get-Item $file).Length
    Write-Output "OK $name ($size bytes)"
  } catch {
    Write-Output "FAIL $name : $($_.Exception.Message)"
  }
}
