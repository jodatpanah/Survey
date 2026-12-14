using System.Text.Json;
using System.Text.RegularExpressions;
using System.Security.Cryptography;
using System.Xml.Linq;
var rules = new Dictionary<string,string> {
["storage"] = "\\b(?:localStorage|sessionStorage|indexedDB|document\\.cookie|cookieStore|openDatabase)\\b",
["service_worker"] = "\\b(?:serviceWorker|ServiceWorker|skipWaiting|clients\\.claim|importScripts|PushManager|pushManager|SyncManager|workbox|respondWith|waitUntil)\\b|addEventListener\\s*\\(\\s*[\\\"\\x27](?:install|activate|fetch|push|sync|notificationclick)[\\\"\\x27]",
["cache"] = "\\b(?:caches\\.(?:open|match|delete|keys)|CacheStorage|cache\\.put|cache\\.addAll|Cache-Control)\\b",
["network"] = "\\b(?:fetch|axios|XMLHttpRequest|WebSocket|EventSource|sendBeacon|ajax|ajaxSetup|ajaxPrefilter|HubConnectionBuilder)\\b|\\$\\.(?:get|post|getJSON)\\s*\\(",
["auth"] = "\\b(?:Authorization|Bearer|accessToken|refreshToken|JWT|OTP|logout|signIn|signOut|credentials|withCredentials|autocomplete|one-time-code)\\b",
["dom_sink"] = "\\b(?:innerHTML|outerHTML|insertAdjacentHTML|document\\.write(?:ln)?|dangerouslySetInnerHTML|v-html|Html\\.Raw|srcdoc)\\b|\\.html\\s*\\(",
["dynamic_execution"] = "\\b(?:eval|Function)\\s*\\(|set(?:Timeout|Interval)\\s*\\(\\s*[\\\"\\x27]",
["sanitization"] = "\\b(?:DOMPurify|sanitizeHtml|sanitize|encodeURIComponent|escapeHtml|textContent|innerText|HtmlEncode)\\b",
["input"] = "\\b(?:FormData|URLSearchParams|checkValidity|setCustomValidity|preventDefault|validate|validation|pattern|required|maxlength)\\b",
["file"] = "\\b(?:FileReader|FileList|Blob|createObjectURL|revokeObjectURL|showOpenFilePicker|download|multipart/form-data)\\b|type\\s*=\\s*[\\\"\\x27]file",
["browser_api"] = "\\b(?:clipboard|geolocation|mediaDevices|getUserMedia|permissions|Notification|BroadcastChannel|SharedWorker|Worker|postMessage|MessageChannel|window\\.open|history\\.(?:pushState|replaceState)|navigator\\.credentials|PublicKeyCredential)\\b",
["navigation"] = "\\b(?:location\\.(?:href|assign|replace|search|hash)|window\\.location|navigate|useNavigate|createBrowserRouter|RouterLink)\\b",
["policy"] = "\\b(?:Content-Security-Policy|Access-Control-Allow-Origin|X-Frame-Options|Strict-Transport-Security|Referrer-Policy|Permissions-Policy|integrity|crossorigin|SameSite|HttpOnly|AntiForgeryToken|RequestVerificationToken|X-CSRF-Token|sandbox)\\b",
["sensitive_identifier"] = "\\b(?:password|passwd|secret|api[_-]?key|client[_-]?secret|connectionString|privateKey|accessToken|refreshToken)\\b",
["debug"] = "\\b(?:console\\.(?:log|debug|trace)|debugger|TODO|FIXME|sourceMappingURL)\\b",
["business_logic"] = "\\b(?:PackageType|QuestionCount|MaxExamViews|TimeLimitInMinutes|UseMobileNo|HasAccessToPackageWithMobile|deadline|countdown|setInterval|shuffle|Math\\.random|permission|isAdmin|isAuthenticated|disabled|readonly)\\b",
["crypto"] = "\\b(?:crypto\\.subtle|crypto\\.getRandomValues|CryptoJS|MD5|SHA1|btoa|atob)\\b",
["third_party"] = "\\b(?:iframe|script\\s+src|import\\s*\\(|@import|importScripts|analytics|gtag)\\b",
["performance"] = "\\b(?:DOMContentLoaded|requestAnimationFrame|IntersectionObserver|MutationObserver|loading\\s*=|defer|async|preload|prefetch)\\b",
["server_boundary"] = "\\b(?:HttpGet|HttpPost|HttpPut|HttpDelete|HttpPatch|AcceptVerbs|Route|Authorize|AllowAnonymous|ValidateAntiForgeryToken|IgnoreAntiforgeryToken|MapGet|MapPost|MapPut|MapDelete|MapPatch|MapControllerRoute|UseCors|UseAuthentication|UseAuthorization)\\b",
["dynamic_endpoint"] = "\\b(?:Url\\.Action|Url\\.RouteUrl|Html\\.BeginForm|asp-action|asp-controller|baseURL|baseUrl|apiUrl|url\\s*:|method\\s*:|type\\s*:)\\b",
};
string Ask(string prompt) { Console.Write(prompt); return (Console.ReadLine() ?? "").Trim().Trim('"'); }
var root = Path.GetFullPath(args.Length>0?args[0]:Ask("Source root: "));
if(!Directory.Exists(root)){Console.WriteLine("Source not found");return;}
var output = Path.GetFullPath(args.Length>1?args[1]:Ask("Output folder: "));
var rel=Path.GetRelativePath(root,output);
if(rel=="." || !(rel==".." || rel.StartsWith(".."+Path.DirectorySeparatorChar)||Path.IsPathRooted(rel))){Console.WriteLine("Output must be outside source");return;}
Directory.CreateDirectory(output);
var skip=new HashSet<string>(new[]{".git",".vs","node_modules","bin","obj","packages","coverage"},StringComparer.OrdinalIgnoreCase);
var ext=new HashSet<string>(".js .ts .jsx .tsx .mjs .cjs .vue .html .htm .cshtml .razor .css .scss .json .webmanifest .cs .csproj .props .config .xml .aspx".Split(' '),StringComparer.OrdinalIgnoreCase);
var inventory=new List<object>();var findings=new List<object>();var endpoints=new List<object>();var packages=new List<object>();var errors=new List<object>();var imports=new List<object>();
var hashes=new Dictionary<string,List<string>>();var counts=new Dictionary<string,int>();
Regex R(string p)=>new(p,RegexOptions.IgnoreCase,TimeSpan.FromSeconds(2));
var compiled=rules.ToDictionary(x=>x.Key,x=>R(x.Value));
const string q="['\"`]";const string v="(?<route>[^'\"`\\r\\n]+)";const string verbs="GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS";
var calls=new (string kind,Regex rx)[]{
("fetch",R(@"\bfetch\s*\(\s*"+q+v+q+@"(?<tail>\s*,\s*\{[^}]{0,1500}\})?")),
("axios_jquery",R(@"(?:axios|\$|jQuery)\s*\.\s*(?<method>"+verbs+@"|getJSON)\s*\(\s*"+q+v+q)),
("xhr",R(@"\.open\s*\(\s*"+q+"(?<method>"+verbs+")"+q+@"\s*,\s*"+q+v+q)),
("ajax_config",R(@"\burl\s*:\s*"+q+v+q)),
("minimal_api",R(@"\bMap(?<method>Get|Post|Put|Patch|Delete|Head|Options)\s*\(\s*"+q+v+q)),
("route_attribute",R(@"\[\s*(?:Http(?<method>Get|Post|Put|Patch|Delete)|Route)\s*\(\s*"+q+v+q)),
("verb_attribute",R(@"\[\s*Http(?<method>Get|Post|Put|Patch|Delete)\s*\]")),
("resource",R(@"\b(?:src|href|action)\s*=\s*"+q+v+q)),
("form",R(@"<form\b(?<tail>[^>]{0,3000})>")),
("razor_action",R(@"\bUrl\.Action\s*\(\s*"+q+v+q)),
("socket",R(@"\b(?:WebSocket|EventSource)\s*\(\s*"+q+v+q)),
("service_worker",R(@"serviceWorker\.register\s*\(\s*"+q+v+q))};
var methodRx=R(@"\b(?:method|type)\s*[:=]\s*['""`]?(?<method>"+verbs+@")\b");
var importRx=R(@"(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)"+q+v+q);
string Safe(string s){if(string.IsNullOrEmpty(s))return "[unresolved]";if(s.Contains("${")||s.Contains("@(")||s.StartsWith("data:")||s.StartsWith("javascript:"))return "[dynamic or inline]";if(Uri.TryCreate(s,UriKind.Absolute,out var u)&&new[]{"http","https","ws","wss"}.Contains(u.Scheme))s="[origin]"+u.AbsolutePath;else if(s.StartsWith("//")){var i=s.IndexOf('/',2);s="[origin]"+(i<0?"":s[i..]);}var cut=s.IndexOfAny(new[]{'?','#'});if(cut>=0)s=s[..cut];return string.Join("/",s.Split('/').Select(x=>x.Length>48||Regex.IsMatch(x,@"\d{4,}|^[a-fA-F0-9-]{24,}$|[^a-zA-Z0-9_.~{}:@$\-\[\]]")?"[redacted]":x));}
void P(string file,string ecosystem,string name,string version,string kind)=>packages.Add(new{file,ecosystem,name=Safe(name),version=Regex.IsMatch(version,@"^[a-zA-Z0-9.*+~^<>=| ,()\[\]\-]{0,100}$")?version:"[redacted]",kind});
var stack=new Stack<string>();stack.Push(root);int scanned=0;
while(stack.Count>0){var dir=stack.Pop();string[] entries;try{entries=Directory.GetFileSystemEntries(dir);}catch(Exception e){errors.Add(new{file=Path.GetRelativePath(root,dir),error=e.GetType().Name});continue;}
foreach(var path in entries){var file=Path.GetRelativePath(root,path);try{var attr=File.GetAttributes(path);if((attr&FileAttributes.ReparsePoint)!=0)continue;if((attr&FileAttributes.Directory)!=0){if(!skip.Contains(Path.GetFileName(path)))stack.Push(path);continue;}var info=new FileInfo(path);bool scan=ext.Contains(info.Extension)&&info.Length<=16*1024*1024;inventory.Add(new{file,bytes=info.Length,scanned=scan});if(!scan)continue;var text=File.ReadAllText(path);if(++scanned%100==0)Console.WriteLine($"Scanned {scanned} files");var hash=Convert.ToHexString(SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(text)));if(!hashes.TryGetValue(hash,out var group))hashes[hash]=group=new();group.Add(file);
var starts=new List<int>{0};for(int i=0;i<text.Length;i++)if(text[i]=='\n')starts.Add(i+1);int Line(int i){int n=starts.BinarySearch(i);return n>=0?n+1:~n;}
foreach(var rule in compiled){try{foreach(Match m in rule.Value.Matches(text)){counts[rule.Key]=counts.GetValueOrDefault(rule.Key)+1;if(counts[rule.Key]<=10000)findings.Add(new{file,line=Line(m.Index),category=rule.Key});}}catch(RegexMatchTimeoutException){errors.Add(new{file,stage=rule.Key,error="timeout"});}}
foreach(var call in calls){try{foreach(Match m in call.rx.Matches(text)){var method=m.Groups["method"].Value.ToUpperInvariant();var route=m.Groups["route"].Value;var tail=m.Groups["tail"].Value;if(call.kind=="form")route=R(@"\baction\s*=\s*"+q+v+q).Match(tail).Groups["route"].Value;if(method.Length==0)method=methodRx.Match(tail).Groups["method"].Value.ToUpperInvariant();if(method=="GETJSON")method="GET";if(method.Length==0)method=call.kind=="fetch"&&tail.Length==0?"GET candidate":"UNKNOWN";endpoints.Add(new{file,line=Line(m.Index),kind=call.kind,method,route=Safe(route)});}}catch(RegexMatchTimeoutException){errors.Add(new{file,stage=call.kind,error="timeout"});}}
foreach(Match m in importRx.Matches(text))imports.Add(new{file,line=Line(m.Index),reference=Safe(m.Groups["route"].Value)});
try{if(info.Name is "package.json" or "package-lock.json" or "packages.lock.json"){using var doc=JsonDocument.Parse(text);var j=doc.RootElement;foreach(var kind in new[]{"dependencies","devDependencies","peerDependencies","optionalDependencies","packages"})if(j.TryGetProperty(kind,out var d)&&d.ValueKind==JsonValueKind.Object)foreach(var p in d.EnumerateObject()){if(p.Value.ValueKind==JsonValueKind.String)P(file,"npm",p.Name,p.Value.GetString()??"",kind);else if(p.Value.ValueKind==JsonValueKind.Object&&p.Value.TryGetProperty("version",out var ver)&&ver.ValueKind==JsonValueKind.String)P(file,"npm",p.Name,ver.GetString()??"",kind);else if(info.Name=="packages.lock.json"&&p.Value.ValueKind==JsonValueKind.Object)foreach(var n in p.Value.EnumerateObject())if(n.Value.ValueKind==JsonValueKind.Object&&n.Value.TryGetProperty("resolved",out var r)&&r.ValueKind==JsonValueKind.String)P(file,"NuGet",n.Name,r.GetString()??"","lock");}}
else if(info.Extension is ".csproj" or ".props"||info.Name=="packages.config"){using var reader=System.Xml.XmlReader.Create(new StringReader(text),new System.Xml.XmlReaderSettings{DtdProcessing=System.Xml.DtdProcessing.Prohibit,XmlResolver=null});foreach(var e in XDocument.Load(reader).Descendants().Where(x=>x.Name.LocalName is "PackageReference" or "PackageVersion" or "package"))P(file,"NuGet",(string?)e.Attribute("Include")??(string?)e.Attribute("id")??"",(string?)e.Attribute("Version")??(string?)e.Attribute("version")??e.Elements().FirstOrDefault(x=>x.Name.LocalName=="Version")?.Value??"",e.Name.LocalName);}}catch(Exception e){errors.Add(new{file,stage="packages",error=e.GetType().Name});}
}catch(Exception e){errors.Add(new{file,error=e.GetType().Name});}}}
var duplicates=hashes.Values.Where(x=>x.Count>1).ToArray();
File.WriteAllText(Path.Combine(output,"frontend-audit.json"),JsonSerializer.Serialize(new{scanned,inventory,endpoints,packages,imports,findings,counts,duplicates,errors,limitations="Regex candidates only; findings capped at 10000 per category; origins masked; no runtime or CVE analysis."},new JsonSerializerOptions{WriteIndented=true}));
File.WriteAllLines(Path.Combine(output,"frontend-summary.txt"),new[]{$"Scanned: {scanned}",$"Endpoints: {endpoints.Count}",$"Packages: {packages.Count}",$"Errors: {errors.Count}"}.Concat(counts.Select(x=>$"{x.Key}: {x.Value}")));
Console.WriteLine("Done: "+output);