# Hilfsserver für leicht.html: zeigt C:\Claude im eigenen PC an und speichert die verkleinerten Modelle. Läuft 20 Minuten, nur auf localhost.
$wurzel=(Resolve-Path "$PSScriptRoot\..\..").Path
Add-Type @"
using System;using System.IO;using System.Net;using System.Threading;
public static class Leicht{public static void Los(string root,int min){var ziel=Path.Combine(root,"feldzug","modelle","leicht")+Path.DirectorySeparatorChar;var l=new HttpListener();l.Prefixes.Add("http://localhost:8770/");l.Start();var ende=DateTime.Now.AddMinutes(min);
while(true){var t=l.GetContextAsync();while(!t.Wait(500))if(DateTime.Now>=ende){l.Stop();return;}var c=t.Result;ThreadPool.QueueUserWorkItem(_=>{try{var q=c.Request;c.Response.Headers.Add("Cache-Control","no-store");
if(q.HttpMethod=="POST"){var o=q.Headers["Origin"];var z=Path.GetFullPath(Path.Combine(ziel,q.QueryString["pfad"]));if(o!="http://localhost:8770"||!z.StartsWith(ziel)||!(z.EndsWith(".bin")||z.EndsWith(".glb"))){c.Response.StatusCode=403;return;}Directory.CreateDirectory(Path.GetDirectoryName(z));using(var f=File.Create(z))q.InputStream.CopyTo(f);return;}
var p=Path.GetFullPath(Path.Combine(root,Uri.UnescapeDataString(q.Url.AbsolutePath).TrimStart('/')));if(!p.StartsWith(root)||!File.Exists(p)){c.Response.StatusCode=404;return;}var e=Path.GetExtension(p);c.Response.ContentType=e==".html"?"text/html; charset=utf-8":e==".js"?"text/javascript":e==".json"?"application/json":"application/octet-stream";var b=File.ReadAllBytes(p);c.Response.ContentLength64=b.Length;c.Response.OutputStream.Write(b,0,b.Length);}catch{}finally{try{c.Response.Close();}catch{}}});}}}
"@
[Leicht]::Los($wurzel,20)
