#requires -Version 5.1
<#
Offline, read-only source inventory. Does not restore, build, install, or contact network.
OutputDirectory must be outside SourceRoot. Review JSON metadata before sharing.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$SourceRoot,
    [Parameter(Mandatory=$true)][string]$OutputDirectory,
    [ValidateRange(1,100)][int]$MaxFileMB=8,
    [ValidateRange(1,10000)][int]$MaxHitsPerRule=250
)
$ErrorActionPreference='Stop'
if (-not (Test-Path -LiteralPath $SourceRoot -PathType Container)) { throw 'SourceRoot does not exist or is not a directory.' }
$root=(Resolve-Path -LiteralPath $SourceRoot).ProviderPath.TrimEnd([char[]]@('\','/'))
$out=[IO.Path]::GetFullPath($OutputDirectory)
$rootFull=[IO.Path]::GetFullPath($root).TrimEnd([char[]]@('\','/'))
if ($out.TrimEnd([char[]]@('\','/')).Equals($rootFull,[StringComparison]::OrdinalIgnoreCase) -or $out.StartsWith($rootFull+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)) { throw 'OutputDirectory must be outside SourceRoot.' }
if (Test-Path -LiteralPath $out) {
    if ((Get-Item -LiteralPath $out -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'OutputDirectory cannot be a reparse point.' }
}
$maxBytes=$MaxFileMB*1MB
$skipDirs=@('.git','.vs','node_modules','bin','obj','.idea','.svn','.hg','packages','coverage','TestResults')
$sourceExt=@('.cs','.cshtml','.razor','.js','.jsx','.ts','.tsx','.vue','.html','.aspx','.ascx','.ashx','.csproj','.vbproj','.fsproj','.config','.json','.xml','.css','.scss','.props','.targets','.sln','.yml','.yaml','.ps1')
$files=New-Object 'System.Collections.Generic.List[object]'
$fileInventory=New-Object 'System.Collections.Generic.List[object]'
$skipped=New-Object 'System.Collections.Generic.List[object]'
$projects=New-Object 'System.Collections.Generic.List[object]'
$packages=New-Object 'System.Collections.Generic.List[object]'
$routes=New-Object 'System.Collections.Generic.List[object]'
$findings=New-Object 'System.Collections.Generic.List[object]'
$imports=New-Object 'System.Collections.Generic.List[object]'
$assets=New-Object 'System.Collections.Generic.List[object]'
$counts=@{};$hits=@{};$hashes=@{};$seen=@{}
function Get-Relative([string]$Path) {
    $full=[IO.Path]::GetFullPath($Path)
    $base=$rootFull+[IO.Path]::DirectorySeparatorChar
    if ($full.StartsWith($base,[StringComparison]::OrdinalIgnoreCase)) { return $full.Substring($base.Length).Replace('\','/') }
    return '[outside-root]'
}
function Add-Skip([string]$Path,[string]$Reason) { $skipped.Add([pscustomobject]@{Path=(Get-Relative $Path);Reason=$Reason}) }
function Add-Package([string]$Manifest,[string]$Ecosystem,[string]$Name,[string]$Version,[string]$Kind) {
    if ([string]::IsNullOrWhiteSpace($Name) -or $Name.Length -gt 180 -or $Name -notmatch '^[A-Za-z0-9_@./+:-]+$') { return }
    if ([string]::IsNullOrWhiteSpace($Version) -or $Version.Length -gt 100 -or $Version -notmatch '^[A-Za-z0-9.*+~^<>=,()\[\] -]+$') { $Version='[unknown]' }
    $key="$Manifest|$Ecosystem|$Name|$Version|$Kind"
    if ($seen.ContainsKey($key)) { return };$seen[$key]=$true
    $packages.Add([pscustomobject]@{Manifest=$Manifest;Ecosystem=$Ecosystem;Name=$Name;Version=$Version;Kind=$Kind})
}
function Add-Route([string]$Path,[int]$Line,[string]$Method,[string]$Template,[string]$Evidence) {
    if ([string]::IsNullOrWhiteSpace($Template) -or $Template.Length -gt 220 -or $Template -notmatch '^[A-Za-z0-9_./~{}:-]+$') { return }
    $key="$Path|$Line|$Method|$Template|$Evidence"
    if ($seen.ContainsKey($key)) { return };$seen[$key]=$true
    $routes.Add([pscustomobject]@{Path=$Path;Line=$Line;Method=$Method;Template=$Template;Evidence=$Evidence;Confidence='Candidate'})
}
function Add-Finding([string]$Rule,[string]$Path,[int]$Line,[string]$Priority) {
    if (-not $hits.ContainsKey($Rule)) { $hits[$Rule]=0 };$hits[$Rule]++
    if ($hits[$Rule] -le $MaxHitsPerRule) { $findings.Add([pscustomobject]@{Rule=$Rule;Path=$Path;Line=$Line;ReviewPriority=$Priority;Confidence='PatternOnly'}) }
}
function Read-SafeText($File) {
    if ($File.Length -gt $maxBytes) { Add-Skip $File.FullName 'FileTooLarge';return $null }
    try { return [IO.File]::ReadAllText($File.FullName) } catch { Add-Skip $File.FullName 'Unreadable';return $null }
}
function Read-SafeXml([string]$Path) {
    $settings=New-Object System.Xml.XmlReaderSettings
    $settings.DtdProcessing=[System.Xml.DtdProcessing]::Prohibit
    $settings.XmlResolver=$null
    $reader=[System.Xml.XmlReader]::Create($Path,$settings)
    try { $doc=New-Object System.Xml.XmlDocument;$doc.XmlResolver=$null;$doc.Load($reader);return $doc } finally { $reader.Dispose() }
}
# Enumerate files without traversing links/junctions or generated/vendor folders.
$stack=New-Object 'System.Collections.Generic.Stack[string]';$stack.Push($rootFull)
while ($stack.Count) {
    $dir=$stack.Pop()
    try { $children=Get-ChildItem -LiteralPath $dir -Force -ErrorAction Stop } catch { Add-Skip $dir 'DirectoryUnreadable';continue }
    foreach ($item in $children) {
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { Add-Skip $item.FullName 'ReparsePoint';continue }
        if ($item.PSIsContainer) {
            if ($skipDirs -contains $item.Name -or $item.Name -eq 'audit') { Add-Skip $item.FullName 'ExcludedDirectory';continue }
            $stack.Push($item.FullName)
        } else { $files.Add($item) }
    }
}
$rules=@(
    @{Id='AUTH_ALLOW_ANONYMOUS';Rx='\[\s*AllowAnonymous\b|\.AllowAnonymous\s*\(';P='High'},
    @{Id='AUTHORIZATION_MARKER';Rx='\[\s*Authorize\b|RequireAuthorization\s*\(|UseAuthorization\s*\(';P='Info'},
    @{Id='AUTHENTICATION_SETUP';Rx='AddAuthentication\s*\(|AddJwtBearer\s*\(|AddCookie\s*\(|UseAuthentication\s*\(';P='Info'},
    @{Id='CSRF_MARKER';Rx='IgnoreAntiforgeryToken|DisableAntiforgery|ValidateAntiForgeryToken|AutoValidateAntiforgeryToken|RequestVerificationToken';P='Review'},
    @{Id='SQL_RAW';Rx='\bFromSqlRaw\b|\bExecuteSqlRaw\b|\bSqlCommand\b|\bExecuteReader\b|\bExecuteNonQuery\b';P='High'},
    @{Id='HTML_RAW';Rx='Html\.Raw\s*\(|\.innerHTML\s*=|\.outerHTML\s*=|dangerouslySetInnerHTML|v-html\s*=|document\.write\s*\(';P='High'},
    @{Id='HTML_DYNAMIC_JQUERY';Rx='\.(?:html|append|prepend)\s*\([^)]*(?:data\.|response\.|[Mm]essage|[Tt]itle)';P='Review'},
    @{Id='REDIRECT';Rx='\b(?:Redirect|RedirectPermanent)\s*\(';P='Review'},
    @{Id='FILE_UPLOAD';Rx='\bIFormFile\b|\bHttpPostedFileBase\b|type\s*=\s*[''"]file[''"]|Request\.Form\.Files';P='High'},
    @{Id='FILE_IO';Rx='\bFile\.(?:WriteAll|ReadAll|Open|Delete|Move)|\bDirectory\.(?:Delete|CreateDirectory)';P='Review'},
    @{Id='OUTBOUND_REQUEST';Rx='\bHttpClient\b|\bWebClient\b|\bHttpWebRequest\b|\bIHttpClientFactory\b';P='Review'},
    @{Id='UNSAFE_DESERIALIZATION';Rx='\bBinaryFormatter\b|\bLosFormatter\b|\bNetDataContractSerializer\b|TypeNameHandling';P='High'},
    @{Id='PROCESS_EXECUTION';Rx='Process\.Start\s*\(|ProcessStartInfo';P='High'},
    @{Id='WEAK_CRYPTO';Rx='\bMD5\b|\bSHA1\b|\bDES\b|\bTripleDES\b|\bnew\s+Random\s*\(';P='Review'},
    @{Id='TLS_BYPASS';Rx='DangerousAcceptAnyServerCertificateValidator|ServerCertificateValidationCallback|RemoteCertificateValidationCallback';P='High'},
    @{Id='CORS';Rx='AllowAnyOrigin|AllowCredentials|AddCors\s*\(|UseCors\s*\(';P='Review'},
    @{Id='DEV_EXPOSURE';Rx='UseDeveloperExceptionPage|UseSwaggerUI|UseDirectoryBrowser|EnableDetailedErrors';P='Review'},
    @{Id='POTENTIAL_SECRET';Rx='(?i)\b(?:password|clientsecret|client_secret|api[_-]?key|access[_-]?token|connectionstring|privatekey|signingkey)\b\s*["'']?\s*[:=]';P='High'},
    @{Id='LOGGING';Rx='console\.(?:log|debug|table)\s*\(|\b(?:LogInformation|LogDebug|LogTrace)\s*\(';P='Review'},
    @{Id='TOKEN_STORAGE';Rx='localStorage|sessionStorage|document\.cookie|Authorization.*Bearer';P='Review'},
    @{Id='TODO_HACK';Rx='\b(?:TODO|FIXME|HACK)\b';P='Info'}
)
foreach ($f in $files) {
    $rel=Get-Relative $f.FullName;$ext=$f.Extension.ToLowerInvariant()
    if (-not $counts.ContainsKey($ext)) {$counts[$ext]=0};$counts[$ext]++
    $isSource=$sourceExt -contains $ext
    $isVendor=($f.Name -match '(?i)\.min\.(?:js|css)$|\.bundle\.(?:js|css)$') -or ($rel -match '(?i)(^|/)(vendor|vendors|plugins|lib|libs|third-party)/')
    $filesOut=[pscustomobject]@{Path=$rel;Bytes=$f.Length;Extension=$ext;VendorCandidate=$isVendor}
    $fileInventory.Add($filesOut)
    # Flag filenames only; never export file contents or secret values.
    if ($f.Name -match '(?i)^\.env(?:\.|$)|^appsettings\.Development\.json$|^secrets\.json$|\.(?:bak|old|orig|tmp|pfx|p12|pem|key|zip|rar|7z|log|map)$') { Add-Finding 'SENSITIVE_OR_BACKUP_FILENAME' $rel 0 'Review' }
    if ($f.Length -gt 0 -and $f.Length -le $maxBytes -and ($isSource -or $ext -in @('.dll','.md','.txt'))) {
        try {$h=(Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash;if(-not $hashes.ContainsKey($h)){$hashes[$h]=New-Object 'System.Collections.Generic.List[string]'};$hashes[$h].Add($rel)} catch {Add-Skip $f.FullName 'HashFailed'}
    }
    if ($ext -in @('.csproj','.vbproj','.fsproj','.props','.targets') -or $f.Name -in @('packages.config','Directory.Packages.props')) {
        try {
            $xml=Read-SafeXml $f.FullName
            if ($ext -in @('.csproj','.vbproj','.fsproj')) {
                $frameworks=@($xml.SelectNodes("//*[local-name()='TargetFramework' or local-name()='TargetFrameworks' or local-name()='TargetFrameworkVersion']") | ForEach-Object { $_.InnerText })
                $projects.Add([pscustomobject]@{Path=$rel;Frameworks=$frameworks;ProjectReferences=$xml.SelectNodes("//*[local-name()='ProjectReference']").Count;AssemblyReferences=$xml.SelectNodes("//*[local-name()='Reference']").Count})
                $assetsPath=Join-Path $f.DirectoryName 'obj\project.assets.json'
                if (Test-Path -LiteralPath $assetsPath -PathType Leaf) {
                    try {
                        $aj=ConvertFrom-Json -InputObject ([IO.File]::ReadAllText($assetsPath))
                        foreach ($lib in $aj.libraries.PSObject.Properties) {
                            if ($lib.Value.type -eq 'package' -and $lib.Name -match '^(.+)/([^/]+)$') { Add-Package $rel 'NuGet' $Matches[1] $Matches[2] 'ResolvedAssetsFile' }
                        }
                    } catch {Add-Skip $assetsPath 'AssetsJsonInvalid'}
                }
            }
            foreach ($node in $xml.SelectNodes("//*[local-name()='PackageReference' or local-name()='PackageVersion' or local-name()='package']")) {
                $name=$node.GetAttribute('Include');if(-not $name){$name=$node.GetAttribute('Update')};if(-not $name){$name=$node.GetAttribute('id')}
                $version=$node.GetAttribute('Version');if(-not $version){$version=$node.GetAttribute('VersionOverride')};if(-not $version){$version=$node.GetAttribute('version')}
                if(-not $version){$vn=$node.SelectSingleNode("*[local-name()='Version' or local-name()='VersionOverride']");if($vn){$version=$vn.InnerText}}
                $kind=if($node.LocalName -eq 'PackageVersion'){'CentralVersion'}elseif($node.LocalName -eq 'package'){'PackagesConfig'}else{'DeclaredReference'}
                Add-Package $rel 'NuGet' $name $version $kind
            }
        } catch {Add-Skip $f.FullName 'XmlInvalidOrUnsupported'}
    }
    if ($f.Name -in @('package.json','package-lock.json','npm-shrinkwrap.json','packages.lock.json')) {
        try {
            $j=ConvertFrom-Json -InputObject ([IO.File]::ReadAllText($f.FullName))
            if ($f.Name -eq 'package.json') {
                foreach ($kind in @('dependencies','devDependencies','peerDependencies','optionalDependencies')) {
                    $obj=$j.PSObject.Properties[$kind].Value
                    if ($obj) {foreach($dep in $obj.PSObject.Properties){Add-Package $rel 'npm' $dep.Name ([string]$dep.Value) $kind}}
                }
            } elseif ($f.Name -eq 'packages.lock.json') {
                foreach($fw in $j.dependencies.PSObject.Properties){foreach($dep in $fw.Value.PSObject.Properties){Add-Package $rel 'NuGet' $dep.Name ([string]$dep.Value.resolved) 'ResolvedPackagesLock'}}
            } elseif ($j.PSObject.Properties['packages']) {
                foreach($dep in $j.packages.PSObject.Properties){if($dep.Name -match '(?:^|/)node_modules/((?:@[^/]+/)?[^/]+)$'){Add-Package $rel 'npm' $Matches[1] ([string]$dep.Value.version) 'ResolvedNpmLock'}}
            } else {
                $todo=New-Object 'System.Collections.Generic.Stack[object]';if($j.dependencies){$todo.Push($j.dependencies)}
                while($todo.Count){$deps=$todo.Pop();foreach($dep in $deps.PSObject.Properties){Add-Package $rel 'npm' $dep.Name ([string]$dep.Value.version) 'ResolvedNpmLockV1';if($dep.Value.dependencies){$todo.Push($dep.Value.dependencies)}}}
            }
        } catch {Add-Skip $f.FullName 'PackageJsonInvalid'}
    }
    if ($ext -eq '.dll') {
        try {$an=[Reflection.AssemblyName]::GetAssemblyName($f.FullName);$assets.Add([pscustomobject]@{Path=$rel;Name=$an.Name;Version=[string]$an.Version;Evidence='AssemblyMetadataNotPackageVersion'})} catch {$assets.Add([pscustomobject]@{Path=$rel;Name=$f.BaseName;Version='Unknown';Evidence='BinaryFile'})}
    }
    if (-not $isSource -or $isVendor) {continue}
    $raw=Read-SafeText $f;if($null -eq $raw){continue}
    $lines=$raw -split '\r?\n'
    if($lines.Count -ge 1000){Add-Finding 'LARGE_SOURCE_FILE' $rel 0 'Info'}
    for($i=0;$i -lt $lines.Count;$i++){
        $line=$lines[$i];$ln=$i+1
        foreach($rule in $rules){if($line -match $rule.Rx){Add-Finding $rule.Id $rel $ln $rule.P}}
        if($ext -eq '.cs'){
            foreach($m in [regex]::Matches($line,'\[\s*(?:Microsoft\.AspNetCore\.Mvc\.)?(HttpGet|HttpPost|HttpPut|HttpDelete|HttpPatch|HttpHead|HttpOptions|Route)\s*(?:\(\s*"([^"]*)")?','IgnoreCase')){
                $method=$m.Groups[1].Value -replace '^Http','';Add-Route $rel $ln $method.ToUpperInvariant() $m.Groups[2].Value 'CSharpAttribute'
            }
            foreach($m in [regex]::Matches($line,'\bMap(Get|Post|Put|Delete|Patch)\s*\(\s*"([^"]*)"','IgnoreCase')){Add-Route $rel $ln $m.Groups[1].Value.ToUpperInvariant() $m.Groups[2].Value 'MinimalApi'}
            if($line -match '\bclass\s+([A-Za-z_][A-Za-z0-9_]*Controller)\b'){Add-Route $rel $ln '' $Matches[1] 'ControllerClass'}
            if($line -match '\busing\s+(?:static\s+)?([A-Za-z_][A-Za-z0-9_.]*)\s*;'){$imports.Add([pscustomobject]@{Path=$rel;Line=$ln;Name=$Matches[1];Kind='CSharpUsing'})}
            if($line -match '\b(?:MapRoute|MapHttpRoute|RegisterRoutes|UseEndpoints|UseMvc)\s*\('){Add-Finding 'CONVENTIONAL_ROUTING_REVIEW' $rel $ln 'Info'}
        }
        if($ext -in @('.js','.ts','.jsx','.tsx','.vue','.cshtml','.razor','.html')){
            foreach($m in [regex]::Matches($line,'(?i)(?:\burl\s*:|\bfetch\s*\(|\$\.(?:get|post)\s*\()\s*[''"](/[A-Za-z][A-Za-z0-9_./{}-]*)')){Add-Route $rel $ln '' $m.Groups[1].Value 'ClientRequestLiteral'}
            foreach($m in [regex]::Matches($line,'(?i)\basp-(controller|action|area)\s*=\s*"([A-Za-z0-9_]+)"')){Add-Route $rel $ln $m.Groups[1].Value.ToUpperInvariant() $m.Groups[2].Value 'RazorTagHelper'}
            foreach($m in [regex]::Matches($line,'(?i)(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)[''"]((?:@[A-Za-z0-9_.-]+/)?[A-Za-z0-9_.-]+(?:/[A-Za-z0-9_./-]+)?)[''"]')){
                $n=$m.Groups[1].Value;if(-not $n.StartsWith('.')){$imports.Add([pscustomobject]@{Path=$rel;Line=$ln;Name=$n;Kind='JavaScriptImport'})}
            }
            foreach($m in [regex]::Matches($line,'(?i)<(?:script|link)\b[^>]*?\b(?:src|href)\s*=\s*[''"]([^''"]+)[''"]')){
                $v=$m.Groups[1].Value
                if($v -match '(?i)(jquery|bootstrap|select2|datatables|sweetalert|tinymce|ckeditor|sortable|cytoscape|fontawesome|rateyo|moment|lodash|axios|chart\.js|quill|dropzone|dompurify)'){
                    $token=[regex]::Match($v,'(?i)(jquery|bootstrap|select2|datatables|sweetalert2?|tinymce|ckeditor|sortable|cytoscape|fontawesome|rateyo|moment|lodash|axios|chart\.js|quill|dropzone|dompurify)').Value
                    $assets.Add([pscustomobject]@{Path=$rel;Line=$ln;Name=$token;Version='Unknown';Evidence='ViewReference'})
                }
            }
        }
    }
}
$duplicates=@($hashes.Values|Where-Object{$_.Count -gt 1}|ForEach-Object{[pscustomobject]@{Paths=$_.ToArray();Count=$_.Count}})
$usage=New-Object 'System.Collections.Generic.List[object]'
foreach($pkg in $packages){
    $matches=@()
    if($pkg.Ecosystem -eq 'npm'){$matches=@($imports|Where-Object{$_.Kind -eq 'JavaScriptImport' -and ($_.Name -eq $pkg.Name -or $_.Name.StartsWith($pkg.Name+'/'))}|Select-Object -First 10 Path,Line)}
    elseif($pkg.Ecosystem -eq 'NuGet'){$matches=@($imports|Where-Object{$_.Kind -eq 'CSharpUsing' -and ($_.Name -eq $pkg.Name -or $_.Name.StartsWith($pkg.Name+'.'))}|Select-Object -First 10 Path,Line)}
    $state=if($matches.Count){'NameMatchOnly'}else{'NoNameMatch_NotProofOfUnused'}
    $usage.Add([pscustomobject]@{Manifest=$pkg.Manifest;Name=$pkg.Name;Ecosystem=$pkg.Ecosystem;State=$state;Evidence=$matches})
}
$report=[ordered]@{
    SchemaVersion='1.1'
    Scope='SourceOnly'
    GeneratedUtc=[DateTime]::UtcNow.ToString('o')
    Safety='Offline; no source snippets or secret values intentionally exported. Review paths and metadata before sharing.'
    Limitations=@('Pattern-based findings are leads, not confirmed vulnerabilities.','Route discovery is incomplete for conventions, reflection, dynamic routes and multiline expressions.','Package usage hints are not proof of runtime usage or non-usage.','No CVE database lookup; verify exact resolved versions and advisories separately.','No restore/build/install, dynamic testing, deployment, VM, IIS or WAF assessment.','Generated folders are excluded; review exclusion list before interpreting absence.')
    Summary=[ordered]@{Files=$files.Count;Projects=$projects.Count;PackageRecords=$packages.Count;RouteCandidates=$routes.Count;AssetRecords=$assets.Count;FindingRecords=$findings.Count;DuplicateGroups=$duplicates.Count;SkippedEntries=$skipped.Count;FileCountsByExtension=$counts;PatternHitCounts=$hits;MaxHitsPerRule=$MaxHitsPerRule}
    Projects=$projects.ToArray();Dependencies=$packages.ToArray();DependencyUsageHints=$usage.ToArray();RouteCandidates=$routes.ToArray();AssetReferences=$assets.ToArray();Findings=$findings.ToArray();ExactDuplicateGroups=$duplicates;Files=$fileInventory.ToArray();Skipped=$skipped.ToArray()
}
[void][IO.Directory]::CreateDirectory($out)
$stamp=[DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss-fff')
$reportPath=Join-Path $out "source-audit-$stamp.json"
$summaryPath=Join-Path $out "source-audit-summary-$stamp.json"
$report|ConvertTo-Json -Depth 16|Set-Content -LiteralPath $reportPath -Encoding UTF8
$report.Summary|ConvertTo-Json -Depth 8|Set-Content -LiteralPath $summaryPath -Encoding UTF8
Write-Host 'Review locally before sharing:'
Write-Host $summaryPath
Write-Host $reportPath
