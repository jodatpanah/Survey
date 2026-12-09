#requires -Version 5.1
<#
Offline, read-only source inventory. No restore, build, install or network requests.
Writes only to OutputDirectory, which must be outside SourceRoot.
Review JSON locally before sharing; relative filenames and route/package names may be confidential.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$SourceRoot,
    [Parameter(Mandatory=$true)][string]$OutputDirectory,
    [ValidateRange(1,100)][int]$MaxFileMB = 8,
    [ValidateRange(1,10000)][int]$MaxHitsPerRule = 250
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath $SourceRoot).ProviderPath
if (-not (Test-Path -LiteralPath $root -PathType Container)) { throw 'SourceRoot must be a directory.' }
$root = [IO.Path]::GetFullPath($root).TrimEnd([char[]]@('\','/'))
$prefix = $root + [IO.Path]::DirectorySeparatorChar
$out = [IO.Path]::GetFullPath($OutputDirectory)
if ($out.TrimEnd([char[]]@('\','/')).Equals($root,[StringComparison]::OrdinalIgnoreCase) -or
    $out.StartsWith($prefix,[StringComparison]::OrdinalIgnoreCase)) { throw 'OutputDirectory must be outside SourceRoot.' }
if (Test-Path -LiteralPath $out) {
    $outItem = Get-Item -LiteralPath $out -Force
    if ($outItem.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'OutputDirectory must not be a reparse point.' }
}
$maxBytes = $MaxFileMB * 1MB
$skipDirs = @('.git','.vs','node_modules','bin','obj','.idea','.svn','.hg','packages','coverage','TestResults')
$sourceExt = @('.cs','.cshtml','.razor','.js','.jsx','.ts','.tsx','.vue','.html','.aspx','.ascx','.ashx','.csproj','.vbproj','.fsproj','.config','.json','.xml','.css','.scss','.props','.targets','.sln','.yml','.yaml','.ps1')
$files = New-Object 'System.Collections.Generic.List[object]'
$skips = New-Object 'System.Collections.Generic.List[object]'
$projects = New-Object 'System.Collections.Generic.List[object]'
$packages = New-Object 'System.Collections.Generic.List[object]'
$routes = New-Object 'System.Collections.Generic.List[object]'
$findings = New-Object 'System.Collections.Generic.List[object]'
$assets = New-Object 'System.Collections.Generic.List[object]'
$imports = New-Object 'System.Collections.Generic.List[object]'
$counts = @{}
$hitCounts = @{}
$hashGroups = @{}
$seenPackages = @{}
$seenAssetsFiles = @{}
$seenRoutes = @{}
$seenImports = @{}
$knownLibs = '(?i)(jquery|bootstrap|select2|datatables|sweetalert2?|tinymce|ckeditor|sortable|cytoscape|jalalidatepicker|fontawesome|font-awesom|rateyo|formrepeater|moment|lodash|axios|chart\.js|quill|dropzone|dompurify|metronic)'
function Rel([string]$p) {
    $full = [IO.Path]::GetFullPath($p)
    if ($full.StartsWith($prefix,[StringComparison]::OrdinalIgnoreCase)) {
        return $full.Substring($prefix.Length).Replace('\','/')
    }
    return '[outside-root]'
}
function Skip([string]$p,[string]$why) {
    $skips.Add([pscustomobject]@{Path=(Rel $p);Reason=$why})
}
function SafeName([string]$v) {
    if ($v -and $v.Length -le 240 -and $v -match '^[A-Za-z0-9_@./+:-]+$' -and $v -notmatch '://|^/|^[A-Za-z]:|@[^/]+:') { return $v }
    return '[unresolved-or-redacted]'
}
function SafeVersion([string]$v) {
    if ($v -and $v.Length -le 100 -and $v -match '^[A-Za-z0-9.*+~^<>=,() \[\]\-]+$') { return $v }
    return '[unresolved-or-redacted]'
}
function AddPackage([string]$file,[string]$ecosystem,[string]$name,[string]$version,[string]$kind,[string]$framework='') {
    $n = SafeName $name
    if ($n -eq '[unresolved-or-redacted]') { return }
    $v = SafeVersion $version
    $key = "$file|$ecosystem|$n|$v|$kind|$framework"
    if ($seenPackages.ContainsKey($key)) { return }
    $seenPackages[$key] = $true
    $packages.Add([pscustomobject]@{Manifest=$file;Ecosystem=$ecosystem;Name=$n;Version=$v;Kind=$kind;Framework=(SafeName $framework)})
}
function AddFinding([string]$rule,[string]$file,[int]$line,[string]$priority) {
    if (-not $hitCounts.ContainsKey($rule)) { $hitCounts[$rule]=0 }
    $hitCounts[$rule]++
    if ($hitCounts[$rule] -le $MaxHitsPerRule) {
        $findings.Add([pscustomobject]@{Rule=$rule;Path=$file;Line=$line;ReviewPriority=$priority;Confidence='PatternOnly'})
    }
}
function AddRoute([string]$file,[int]$line,[string]$method,[string]$route,[string]$kind) {
    # Never export query strings, absolute URLs, or arbitrary route expressions.
    if ($route -and ($route.Length -gt 220 -or $route -notmatch '^[A-Za-z0-9_./~{}\[\]:?*()=-]+$' -or $route -match '://|//|[?].*=')) { return }
    $key = "$file|$line|$method|$route|$kind"
    if ($seenRoutes.ContainsKey($key)) { return }
    $seenRoutes[$key]=$true
    $routes.Add([pscustomobject]@{Path=$file;Line=$line;Method=$method;Template=$route;Evidence=$kind;Confidence='Candidate'})
}
function ReadText($f) {
    if ($f.Length -gt $maxBytes) { Skip $f.FullName 'TooLarge'; return $null }
    try { return [IO.File]::ReadAllText($f.FullName) }
    catch { Skip $f.FullName 'Unreadable'; return $null }
}
function ReadXml([string]$path) {
    $settings = New-Object System.Xml.XmlReaderSettings
    $settings.DtdProcessing = [System.Xml.DtdProcessing]::Prohibit
    $settings.XmlResolver = $null
    $reader = [System.Xml.XmlReader]::Create($path,$settings)
    try {
        $xml = New-Object System.Xml.XmlDocument
        $xml.XmlResolver = $null
        $xml.Load($reader)
        return ,$xml
    } finally { $reader.Dispose() }
}
function GetProp($obj,[string]$name) {
    if ($null -eq $obj) { return $null }
    $p = $obj.PSObject.Properties[$name]
    if ($null -ne $p) { return $p.Value }
    return $null
}
function ReadAssets([string]$full) {
    if (-not (Test-Path -LiteralPath $full -PathType Leaf)) { return }
    if ($seenAssetsFiles.ContainsKey($full)) { return }
    $seenAssetsFiles[$full]=$true
    try {
        $f = Get-Item -LiteralPath $full -Force
        $parent = Get-Item -LiteralPath $f.DirectoryName -Force
        if (($f.Attributes -band [IO.FileAttributes]::ReparsePoint) -or ($parent.Attributes -band [IO.FileAttributes]::ReparsePoint)) { Skip $full 'ReparsePoint'; return }
        $raw = ReadText $f
        if ($null -eq $raw) { return }
        $j = ConvertFrom-Json -InputObject $raw
        $relative = Rel $full
        foreach ($lib in $j.libraries.PSObject.Properties) {
            if ($lib.Value.type -eq 'package' -and $lib.Name -match '^(.+)/([^/]+)$') {
                AddPackage $relative 'NuGet' $Matches[1] $Matches[2] 'ResolvedExistingAssets'
            }
        }
        foreach ($fw in $j.project.frameworks.PSObject.Properties) {
            if ($null -eq $fw.Value.dependencies) { continue }
            foreach ($dep in $fw.Value.dependencies.PSObject.Properties) {
                AddPackage $relative 'NuGet' $dep.Name ([string]$dep.Value.version) 'DirectExistingAssets' $fw.Name
            }
        }
    } catch { Skip $full 'AssetsParseError' }
}
# Enumerate without following symbolic links/junctions, or descending generated/vendor directories.
$pending = New-Object 'System.Collections.Generic.Stack[string]'
$pending.Push($root)
while ($pending.Count -gt 0) {
    $dir = $pending.Pop()
    try { $children = @(Get-ChildItem -LiteralPath $dir -Force -ErrorAction Stop) }
    catch { Skip $dir 'DirectoryUnreadable'; continue }
    foreach ($f in $children) {
        if ($f.Attributes -band [IO.FileAttributes]::ReparsePoint) { Skip $f.FullName 'ReparsePoint'; continue }
        if ($f.PSIsContainer) {
            if ($skipDirs -contains $f.Name) { Skip $f.FullName 'ExcludedDirectory'; continue }
            if ($f.Name -eq 'audit') { Skip $f.FullName 'AuditOutputDirectory'; continue }
            $pending.Push($f.FullName)
        } else { $files.Add($f) }
    }
}
$inventory = New-Object 'System.Collections.Generic.List[object]'
$rules = @(
    @{Id='AUTH_ALLOW_ANONYMOUS';Pattern='\[\s*AllowAnonymous\b|\.AllowAnonymous\s*\(';Priority='High'},
    @{Id='AUTHORIZATION_MARKER';Pattern='\[\s*Authorize\b|\.RequireAuthorization\s*\(|\bUseAuthorization\s*\(';Priority='Info'},
    @{Id='AUTHENTICATION_SETUP';Pattern='\b(?:AddAuthentication|AddJwtBearer|AddCookie|UseAuthentication)\s*\(';Priority='Info'},
    @{Id='CSRF_DISABLED_OR_MARKER';Pattern='IgnoreAntiforgeryToken|DisableAntiforgery|ValidateAntiForgeryToken|AutoValidateAntiforgeryToken|RequestVerificationToken';Priority='Review'},
    @{Id='SQL_RAW';Pattern='\b(?:FromSqlRaw|ExecuteSqlRaw|SqlCommand|ExecuteReader|ExecuteNonQuery)\b';Priority='High'},
    @{Id='HTML_RAW';Pattern='Html\.Raw\s*\(|\.innerHTML\s*=|\.outerHTML\s*=|dangerouslySetInnerHTML|v-html\s*=|document\.write\s*\(';Priority='High'},
    @{Id='HTML_DYNAMIC_JQUERY';Pattern='\.(?:html|append|prepend)\s*\([^)]*(?:data\.|response\.|item\.|[Mm]essage|[Tt]itle|[Hh]tml)';Priority='Review'},
    @{Id='OPEN_REDIRECT';Pattern='\b(?:Redirect|RedirectPermanent|Response\.Redirect)\s*\(';Priority='Review'},
    @{Id='FILE_UPLOAD';Pattern='\bIFormFile\b|\bHttpPostedFileBase\b|type\s*=\s*[''"]file[''"]|Request\.Form\.Files';Priority='High'},
    @{Id='FILE_IO';Pattern='\b(?:File\.(?:WriteAll|ReadAll|Open|Delete|Move)|Path\.Combine|Directory\.(?:Delete|CreateDirectory))';Priority='Review'},
    @{Id='OUTBOUND_REQUEST';Pattern='\b(?:HttpClient|WebClient|HttpWebRequest|IHttpClientFactory)\b';Priority='Review'},
    @{Id='UNSAFE_DESERIALIZATION';Pattern='\b(?:BinaryFormatter|LosFormatter|NetDataContractSerializer|TypeNameHandling)\b';Priority='High'},
    @{Id='PROCESS_EXECUTION';Pattern='\bProcess\.Start\s*\(|\bProcessStartInfo\b';Priority='High'},
    @{Id='WEAK_CRYPTO_MARKER';Pattern='\b(?:MD5|SHA1|DES|TripleDES|Random)\b';Priority='Review'},
    @{Id='TLS_VALIDATION_BYPASS';Pattern='DangerousAcceptAnyServerCertificateValidator|ServerCertificateValidationCallback|RemoteCertificateValidationCallback';Priority='High'},
    @{Id='CORS_POLICY';Pattern='\b(?:AllowAnyOrigin|AllowAnyHeader|AllowAnyMethod|AllowCredentials|AddCors|UseCors)\s*\(';Priority='Review'},
    @{Id='DEVELOPMENT_EXPOSURE';Pattern='UseDeveloperExceptionPage|UseSwaggerUI|UseSwagger\s*\(|UseDirectoryBrowser|EnableDetailedErrors';Priority='Review'},
    @{Id='POTENTIAL_SECRET_KEY';Pattern='(?i)\b(?:password|clientsecret|client_secret|api[_-]?key|access[_-]?token|connectionstring|privatekey|signingkey)\b\s*["'']?\s*[:=]';Priority='High'},
    @{Id='LOGGING_REVIEW';Pattern='console\.(?:log|debug|table)\s*\(|\b(?:LogInformation|LogDebug|LogTrace|LogError)\s*\(';Priority='Review'},
    @{Id='TOKEN_STORAGE';Pattern='localStorage|sessionStorage|document\.cookie|Authorization.*Bearer';Priority='Review'},
    @{Id='EXAM_OTP_LOGIC';Pattern='\b(?:TimeLimitInMinutes|MaxExamViews|EnteredOtp|VerificationCodeSendCount|LastWrongLoginCount|VoteQuestionItemWeight|IsCorrect)\b';Priority='Review'},
    @{Id='RUNTIME_DYNAMIC_LOAD';Pattern='Assembly\.Load|Activator\.CreateInstance|GetType\s*\(|\bimport\s*\(';Priority='Info'},
    @{Id='TODO_HACK';Pattern='\b(?:TODO|FIXME|HACK)\b';Priority='Info'}
)
foreach ($f in $files) {
    $rel = Rel $f.FullName
    $ext = $f.Extension.ToLowerInvariant()
    if (-not $counts.ContainsKey($ext)) { $counts[$ext]=0 }; $counts[$ext]++
    $isSource = $sourceExt -contains $ext
    $isVendor = $f.Name -match '(?i)(\.min\.(js|css)$|\.bundle\.(js|css)$)' -or $rel -match '(?i)(^|/)(vendor|vendors|plugins|lib|libs|third-party)/'
    $inventory.Add([pscustomobject]@{Path=$rel;Bytes=$f.Length;Extension=$ext;VendorCandidate=$isVendor})
    if ($f.Name -match '(?i)(^\.env(?:\.|$)|^appsettings\.Development\.json$|^secrets\.json$|^web\.Debug\.config$|\.(?:bak|old|orig|tmp|pfx|p12|pem|key|sql|zip|rar|7z|log|map)$)' -or $rel -match '(?i)(^|/)(backup|backups|old|temp|test|tests|sample|samples|debug|publish)(/|$)') {
        AddFinding 'FILE_HYGIENE_CANDIDATE' $rel 0 'Review'
    }
    if ($f.Length -gt 0 -and $f.Length -le $maxBytes -and ($isSource -or $ext -in @('.dll','.md','.txt','.bak'))) {
        try {
            $h = (Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash
            if (-not $hashGroups.ContainsKey($h)) { $hashGroups[$h]=New-Object 'System.Collections.Generic.List[string]' }
            $hashGroups[$h].Add($rel)
        } catch { Skip $f.FullName 'HashError' }
    }
    if ($ext -in @('.csproj','.vbproj','.fsproj','.props','.targets') -or $f.Name -in @('packages.config','Directory.Packages.props')) {
        if ($f.Length -gt $maxBytes) { Skip $f.FullName 'TooLargeXml'; continue }
        try {
            $xml = ReadXml $f.FullName
            if ($ext -in @('.csproj','.vbproj','.fsproj')) {
                $fw = @($xml.SelectNodes("//*[local-name()='TargetFramework' or local-name()='TargetFrameworks' or local-name()='TargetFrameworkVersion']") | ForEach-Object { ($_.InnerText -split ';' | ForEach-Object { SafeVersion $_ }) })
                $projects.Add([pscustomobject]@{Path=$rel;Sdk=(SafeName $xml.DocumentElement.GetAttribute('Sdk'));Frameworks=$fw;ProjectReferenceCount=$xml.SelectNodes("//*[local-name()='ProjectReference']").Count;AssemblyReferenceCount=$xml.SelectNodes("//*[local-name()='Reference']").Count})
                ReadAssets (Join-Path $f.DirectoryName 'obj\project.assets.json')
            }
            foreach ($node in $xml.SelectNodes("//*[local-name()='PackageReference' or local-name()='PackageVersion' or local-name()='package']")) {
                $name = $node.GetAttribute('Include')
                if (-not $name) { $name=$node.GetAttribute('Update') }
                if (-not $name) { $name=$node.GetAttribute('id') }
                $version = $node.GetAttribute('VersionOverride')
                if (-not $version) { $version=$node.GetAttribute('Version') }
                if (-not $version) { $version=$node.GetAttribute('version') }
                if (-not $version) {
                    $vNode=$node.SelectSingleNode("*[local-name()='VersionOverride' or local-name()='Version']")
                    if ($vNode) { $version=$vNode.InnerText }
                }
                $kind = if ($node.LocalName -eq 'PackageVersion') { 'CentralVersion' } elseif ($node.LocalName -eq 'package') { 'PackagesConfig' } else { 'DeclaredReference' }
                AddPackage $rel 'NuGet' $name $version $kind
            }
        } catch { Skip $f.FullName 'XmlParseError' }
    }
    if ($f.Name -in @('package.json','package-lock.json','packages.lock.json','npm-shrinkwrap.json')) {
        try {
            $raw=ReadText $f
            if ($null -ne $raw) {
                $j=ConvertFrom-Json -InputObject $raw
                if ($f.Name -eq 'package.json') {
                    foreach ($kind in @('dependencies','devDependencies','peerDependencies','optionalDependencies')) {
                        $obj=GetProp $j $kind
                        if ($null -eq $obj) { continue }
                        foreach ($dep in $obj.PSObject.Properties) { AddPackage $rel 'npm' $dep.Name ([string]$dep.Value) $kind }
                    }
                } elseif ($f.Name -eq 'packages.lock.json') {
                    foreach ($fw in $j.dependencies.PSObject.Properties) {
                        foreach ($dep in $fw.Value.PSObject.Properties) {
                            AddPackage $rel 'NuGet' $dep.Name ([string]$dep.Value.resolved) ('Lockfile-'+(SafeName $dep.Value.type)) $fw.Name
                        }
                    }
                } elseif ($null -ne (GetProp $j 'packages')) {
                    foreach ($dep in $j.packages.PSObject.Properties) {
                        if ($dep.Name -match '(?:^|/)node_modules/((?:@[^/]+/)?[^/]+)$') {
                            AddPackage $rel 'npm' $Matches[1] ([string]$dep.Value.version) 'ResolvedLockfile'
                        }
                    }
                } else {
                    # npm v1 lockfiles nest dependencies.
                    $stack=New-Object 'System.Collections.Generic.Stack[object]'
                    $deps=GetProp $j 'dependencies'
                    if ($null -ne $deps) { $stack.Push($deps) }
                    while ($stack.Count -gt 0) {
                        $deps=$stack.Pop()
                        foreach ($dep in $deps.PSObject.Properties) {
                            AddPackage $rel 'npm' $dep.Name ([string]$dep.Value.version) 'ResolvedLockfileV1'
                            $child=GetProp $dep.Value 'dependencies'
                            if ($null -ne $child) { $stack.Push($child) }
                        }
                    }
                }
            }
        } catch { Skip $f.FullName 'JsonParseError' }
    }
    if ($f.Name -match '^(yarn\.lock|pnpm-lock\.yaml|bower\.json|libman\.json|nuget\.config|global\.json)$') {
        AddFinding 'OTHER_MANIFEST_REVIEW' $rel 0 'Info'
    }
    if ($ext -eq '.dll') {
        try {
            $an=[Reflection.AssemblyName]::GetAssemblyName($f.FullName)
            $assets.Add([pscustomobject]@{Path=$rel;Name=(SafeName $an.Name);Version=([string]$an.Version);Evidence='AssemblyMetadataNotNuGetVersion'})
        } catch { $assets.Add([pscustomobject]@{Path=$rel;Name=(SafeName $f.BaseName);Version='Unknown';Evidence='BinaryFile'}) }
    }
    if ($ext -in @('.js','.css') -and ($isVendor -or $f.Name -match $knownLibs)) {
        $assets.Add([pscustomobject]@{Path=$rel;Name=(SafeName $f.Name);Version='VerifyFileMetadata';Evidence='LocalAssetFilename'})
    }
    if (-not $isSource -or $isVendor -or $f.Name -in @('package-lock.json','packages.lock.json','npm-shrinkwrap.json')) { continue }
    $raw=ReadText $f
    if ($null -eq $raw) { continue }
    $lines=$raw -split '\r?\n'
    if ($lines.Count -ge 1000) { AddFinding 'LARGE_SOURCE_FILE' $rel 0 'Info' }
    if ($ext -in @('.js','.ts','.jsx','.tsx','.vue','.cshtml','.razor','.html')) {
        # Capture multiline literals and derive a method hint only from an adjacent AJAX property.
        foreach ($m in [regex]::Matches($raw,'(?i)(?:\burl\s*:|\bfetch\s*\(|\$\.(?:get|post)\s*\()\s*[''"](/[A-Za-z][A-Za-z0-9_./{}-]*)')) {
            $number = 1 + [regex]::Matches($raw.Substring(0,$m.Index),'\n').Count
            $method = ''
            if ($m.Value -match '^\$\.(get|post)') { $method=$Matches[1].ToUpperInvariant() }
            elseif ($m.Value -match '^url\s*:') {
                $offset=[Math]::Max(0,$m.Index-500)
                $before=$raw.Substring($offset,$m.Index-$offset)
                $ajaxIndex=$before.LastIndexOf('.ajax(')
                if ($ajaxIndex -ge 0) {
                    $fragment=$before.Substring($ajaxIndex)
                    if ($fragment -match '(?i)\b(?:type|method)\s*:\s*[''"](GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS)[''"]') { $method=$Matches[1].ToUpperInvariant() }
                }
                if (-not $method) {
                    $after=$raw.Substring($m.Index+$m.Length,[Math]::Min(250,$raw.Length-$m.Index-$m.Length))
                    if ($after -match '(?i)^[''"]\s*,\s*(?:type|method)\s*:\s*[''"](GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS)[''"]') { $method=$Matches[1].ToUpperInvariant() }
                }
            }
            AddRoute $rel $number $method $m.Groups[1].Value 'ClientRequestLiteral_MethodHint'
        }
    }
    for ($i=0; $i -lt $lines.Count; $i++) {
        $line=$lines[$i]; $number=$i+1
        foreach ($rule in $rules) {
            if ($line -match $rule.Pattern) { AddFinding $rule.Id $rel $number $rule.Priority }
        }
        if ($ext -eq '.cs') {
            foreach ($m in [regex]::Matches($line,'\[\s*(?:Microsoft\.AspNetCore\.Mvc\.)?(HttpGet|HttpPost|HttpPut|HttpDelete|HttpPatch|HttpHead|HttpOptions|Route|Area)\s*(?:\(\s*(?:"([^"]*)")?)?', 'IgnoreCase')) {
                $method=$m.Groups[1].Value -replace '^Http',''
                AddRoute $rel $number $method.ToUpperInvariant() $m.Groups[2].Value 'CSharpAttributeFragment'
            }
            foreach ($m in [regex]::Matches($line,'\bMap(Get|Post|Put|Delete|Patch|Methods|Group|ControllerRoute|Controllers|FallbackToController|RazorPages|Hub|HealthChecks|DefaultControllerRoute)\s*\(\s*(?:"([^"]*)")?', 'IgnoreCase')) {
                AddRoute $rel $number $m.Groups[1].Value.ToUpperInvariant() $m.Groups[2].Value 'CSharpMapFragment'
            }
            if ($line -match '\bclass\s+([A-Za-z_][A-Za-z0-9_]*Controller)\b') {
                AddRoute $rel $number '' $Matches[1] 'ControllerClass'
            }
            if ($f.BaseName -match 'Controller
            if ($line -match '\busing\s+(?:static\s+)?([A-Za-z_][A-Za-z0-9_.]*)\s*;') {
                $name=$Matches[1];$key="$rel|$name"
                if (-not $seenImports.ContainsKey($key)) { $seenImports[$key]=$true;$imports.Add([pscustomobject]@{Path=$rel;Line=$number;Name=$name;Kind='CSharpUsing'}) }
            }
        }
        if ($ext -in @('.js','.ts','.jsx','.tsx','.vue','.cshtml','.razor','.html')) {

            foreach ($m in [regex]::Matches($line,'(?i)\basp-(controller|action|area)\s*=\s*"([A-Za-z0-9_]+)"')) {
                AddRoute $rel $number $m.Groups[1].Value.ToUpperInvariant() $m.Groups[2].Value 'RazorTagHelperFragment'
            }
            foreach ($m in [regex]::Matches($line,'(?i)(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)[''"]((?:@[A-Za-z0-9_.-]+/)?[A-Za-z0-9_.-]+(?:/[A-Za-z0-9_./-]+)?)[''"]')) {
                $name=$m.Groups[1].Value
                if ($name.StartsWith('.')) { continue }
                $key="$rel|$name"
                if (-not $seenImports.ContainsKey($key)) { $seenImports[$key]=$true;$imports.Add([pscustomobject]@{Path=$rel;Line=$number;Name=$name;Kind='JavaScriptImport'}) }
            }
            foreach ($m in [regex]::Matches($line,'(?i)<(?:script|link)\b[^>]*?\b(?:src|href)\s*=\s*[''"]([^''"]+)[''"]')) {
                $v=$m.Groups[1].Value
                if ($v -match $knownLibs) {
                    # Report only the matched library token, not an external URL.
                    $assets.Add([pscustomobject]@{Path=$rel;Line=$number;Name=$Matches[1];Version='Unknown';Evidence='ViewAssetReference'})
                }
            }
        }
    }
}
$duplicates = @($hashGroups.Values | Where-Object { $_.Count -gt 1 } | ForEach-Object { [pscustomobject]@{Paths=$_.ToArray();Count=$_.Count} })
# Export dependency usage hints only; no automatic removal recommendations.
$usage = New-Object 'System.Collections.Generic.List[object]'
foreach ($pkg in @($packages.ToArray() | Where-Object { $_.Kind -in @('DeclaredReference','PackagesConfig','dependencies','devDependencies','peerDependencies','optionalDependencies') })) {
    $evidence = @($imports.ToArray() | Where-Object {
        if ($pkg.Ecosystem -eq 'npm') { $_.Kind -eq 'JavaScriptImport' -and ($_.Name -eq $pkg.Name -or $_.Name.StartsWith($pkg.Name+'/')) }
        else { $_.Kind -eq 'CSharpUsing' -and ($_.Name -eq $pkg.Name -or $_.Name.StartsWith($pkg.Name+'.')) }
    } | Select-Object -First 10 Path,Line,Kind)
    $state = if ($evidence.Count) { 'NameMatchOnly' } else { 'NoNameMatch_NotProofOfUnused' }
    $usage.Add([pscustomobject]@{Manifest=$pkg.Manifest;Name=$pkg.Name;Ecosystem=$pkg.Ecosystem;State=$state;Evidence=$evidence})
}
$report=[ordered]@{
    SchemaVersion='1.0'
    Scope='SourceOnly'
    GeneratedUtc=[DateTime]::UtcNow.ToString('o')
    Safety='Offline; no source snippets or secret values; review metadata before sharing.'
    Limitations=@('Regex candidates, not a complete compiler/routing model.','No network/CVE lookup; versions require verification.','Existing lock/assets may be stale; no restore or build performed.','Usage name match is not execution evidence.','Generated/vendor directories excluded; selected assets metadata read separately.','No dynamic scan, deployment, IIS, VM or WAF verification.','No secrets are exported intentionally; paths and names still require local review.')
    Summary=[ordered]@{Files=$files.Count;Projects=$projects.Count;PackageRecords=$packages.Count;RouteCandidates=$routes.Count;AssetRecords=$assets.Count;FindingRecords=$findings.Count;DuplicateGroups=$duplicates.Count;SkippedEntries=$skips.Count;FileCountsByExtension=$counts;PatternHitCounts=$hitCounts;MaxHitsPerRule=$MaxHitsPerRule}
    Projects=$projects.ToArray()
    Dependencies=$packages.ToArray()
    DependencyUsageHints=$usage.ToArray()
    RouteCandidates=$routes.ToArray()
    AssetReferences=$assets.ToArray()
    Findings=$findings.ToArray()
    ExactDuplicateGroups=$duplicates
    Files=$inventory.ToArray()
    Skipped=$skips.ToArray()
}
[void][IO.Directory]::CreateDirectory($out)
$stamp=[DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss-fff')
$reportPath=Join-Path $out "source-audit-$stamp.json"
$summaryPath=Join-Path $out "source-audit-summary-$stamp.json"
$report | ConvertTo-Json -Depth 16 | Set-Content -LiteralPath $reportPath -Encoding UTF8
$report.Summary | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $summaryPath -Encoding UTF8
Write-Host "Review locally before sharing:"
Write-Host $summaryPath
Write-Host $reportPath
 -and $line -match '\bpublic\s+(?:async\s+)?(?:Task\s*<[^>]+>|ValueTask\s*<[^>]+>|ActionResult(?:\s*<[^>]+>)?|IActionResult|JsonResult|ViewResult|PartialViewResult|ContentResult|FileResult|RedirectResult|HttpResponseMessage)\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(') {
                AddRoute $rel $number '' $Matches[1] 'ControllerActionSignature'
            }
            if ($line -match '\b(?:MapRoute|MapHttpRoute|RegisterRoutes|UseEndpoints|UseMvc)\s*\(') {
                AddFinding 'CONVENTIONAL_ROUTE_REVIEW' $rel $number 'Info'
            }
            if ($line -match '\busing\s+(?:static\s+)?([A-Za-z_][A-Za-z0-9_.]*)\s*;') {
                $name=$Matches[1];$key="$rel|$name"
                if (-not $seenImports.ContainsKey($key)) { $seenImports[$key]=$true;$imports.Add([pscustomobject]@{Path=$rel;Line=$number;Name=$name;Kind='CSharpUsing'}) }
            }
        }
        if ($ext -in @('.js','.ts','.jsx','.tsx','.vue','.cshtml','.razor','.html')) {
            foreach ($m in [regex]::Matches($line,'(?i)(?:\burl\s*:|\bfetch\s*\(|\$\.(?:get|post)\s*\()\s*[''"](/[A-Za-z][A-Za-z0-9_./{}-]*)')) {
                AddRoute $rel $number '' $m.Groups[1].Value 'ClientRequestLiteral'
            }
            foreach ($m in [regex]::Matches($line,'(?i)\basp-(controller|action|area)\s*=\s*"([A-Za-z0-9_]+)"')) {
                AddRoute $rel $number $m.Groups[1].Value.ToUpperInvariant() $m.Groups[2].Value 'RazorTagHelperFragment'
            }
            foreach ($m in [regex]::Matches($line,'(?i)(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)[''"]((?:@[A-Za-z0-9_.-]+/)?[A-Za-z0-9_.-]+(?:/[A-Za-z0-9_./-]+)?)[''"]')) {
                $name=$m.Groups[1].Value
                if ($name.StartsWith('.')) { continue }
                $key="$rel|$name"
                if (-not $seenImports.ContainsKey($key)) { $seenImports[$key]=$true;$imports.Add([pscustomobject]@{Path=$rel;Line=$number;Name=$name;Kind='JavaScriptImport'}) }
            }
            foreach ($m in [regex]::Matches($line,'(?i)<(?:script|link)\b[^>]*?\b(?:src|href)\s*=\s*[''"]([^''"]+)[''"]')) {
                $v=$m.Groups[1].Value
                if ($v -match $knownLibs) {
                    # Report only the matched library token, not an external URL.
                    $assets.Add([pscustomobject]@{Path=$rel;Line=$number;Name=$Matches[1];Version='Unknown';Evidence='ViewAssetReference'})
                }
            }
        }
    }
}
$duplicates = @($hashGroups.Values | Where-Object { $_.Count -gt 1 } | ForEach-Object { [pscustomobject]@{Paths=$_.ToArray();Count=$_.Count} })
# Export dependency usage hints only; no automatic removal recommendations.
$usage = New-Object 'System.Collections.Generic.List[object]'
foreach ($pkg in @($packages.ToArray() | Where-Object { $_.Kind -in @('DeclaredReference','PackagesConfig','dependencies','devDependencies','peerDependencies','optionalDependencies') })) {
    $evidence = @($imports.ToArray() | Where-Object {
        if ($pkg.Ecosystem -eq 'npm') { $_.Kind -eq 'JavaScriptImport' -and ($_.Name -eq $pkg.Name -or $_.Name.StartsWith($pkg.Name+'/')) }
        else { $_.Kind -eq 'CSharpUsing' -and ($_.Name -eq $pkg.Name -or $_.Name.StartsWith($pkg.Name+'.')) }
    } | Select-Object -First 10 Path,Line,Kind)
    $state = if ($evidence.Count) { 'NameMatchOnly' } else { 'NoNameMatch_NotProofOfUnused' }
    $usage.Add([pscustomobject]@{Manifest=$pkg.Manifest;Name=$pkg.Name;Ecosystem=$pkg.Ecosystem;State=$state;Evidence=$evidence})
}
$report=[ordered]@{
    SchemaVersion='1.0'
    Scope='SourceOnly'
    GeneratedUtc=[DateTime]::UtcNow.ToString('o')
    Safety='Offline; no source snippets or secret values; review metadata before sharing.'
    Limitations=@('Regex candidates, not a complete compiler/routing model.','No network/CVE lookup; versions require verification.','Existing lock/assets may be stale; no restore or build performed.','Usage name match is not execution evidence.','Generated/vendor directories excluded; selected assets metadata read separately.','No dynamic scan, deployment, IIS, VM or WAF verification.','No secrets are exported intentionally; paths and names still require local review.')
    Summary=[ordered]@{Files=$files.Count;Projects=$projects.Count;PackageRecords=$packages.Count;RouteCandidates=$routes.Count;AssetRecords=$assets.Count;FindingRecords=$findings.Count;DuplicateGroups=$duplicates.Count;SkippedEntries=$skips.Count;FileCountsByExtension=$counts;PatternHitCounts=$hitCounts;MaxHitsPerRule=$MaxHitsPerRule}
    Projects=$projects.ToArray()
    Dependencies=$packages.ToArray()
    DependencyUsageHints=$usage.ToArray()
    RouteCandidates=$routes.ToArray()
    AssetReferences=$assets.ToArray()
    Findings=$findings.ToArray()
    ExactDuplicateGroups=$duplicates
    Files=$inventory.ToArray()
    Skipped=$skips.ToArray()
}
[void][IO.Directory]::CreateDirectory($out)
$stamp=[DateTime]::UtcNow.ToString('yyyyMMdd-HHmmss-fff')
$reportPath=Join-Path $out "source-audit-$stamp.json"
$summaryPath=Join-Path $out "source-audit-summary-$stamp.json"
$report | ConvertTo-Json -Depth 16 | Set-Content -LiteralPath $reportPath -Encoding UTF8
$report.Summary | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $summaryPath -Encoding UTF8
Write-Host "Review locally before sharing:"
Write-Host $summaryPath
Write-Host $reportPath
