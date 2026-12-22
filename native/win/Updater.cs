using System;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net.Http;
using System.Reflection;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Diagnostics;

static class Updater {
    static readonly string[] files={"Qinling.exe","game/index.html","WebView2Loader.dll","Microsoft.Web.WebView2.Core.dll","Microsoft.Web.WebView2.WinForms.dll","LICENSE.txt","NOTICE.txt","Readme.txt"};
    static readonly string baseDir=Path.Combine(Game.Data,"Versions");
    static readonly string marker=Path.Combine(Game.Data,"current.txt");
    static string Hash(byte[] bytes){
        using(var sha=SHA256.Create())return BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-","").ToLowerInvariant();
    }
    static bool Verify(string dir,string tag){
        var manifest=tag+"\n";
        foreach(var f in files)manifest+=Hash(File.ReadAllBytes(Path.Combine(dir,f)))+"  "+f+"\n";
        using(var stream=Assembly.GetExecutingAssembly().GetManifestResourceStream("signer.cer"))
        using(var buf=new MemoryStream()){
            stream.CopyTo(buf);
            using(var cert=new X509Certificate2(buf.ToArray()))
            using(var rsa=cert.GetRSAPublicKey()){
                return rsa.VerifyData(Encoding.UTF8.GetBytes(manifest),File.ReadAllBytes(Path.Combine(dir,"release.sig")),HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1);
            }
        }
    }
    static bool IsLater(string tag){
        return Regex.IsMatch(tag,@"^v?[0-9]{1,4}\.[0-9]{1,3}\.[0-9]{1,3}$")&&
            new Version(tag.TrimStart('v'))>Assembly.GetExecutingAssembly().GetName().Version;
    }
    public static bool LaunchLatest(){
        try{
            if(!File.Exists(marker))return false;
            var lines=File.ReadAllLines(marker);
            if(lines.Length!=2||!IsLater(lines[0])||!Regex.IsMatch(lines[1],"^[a-f0-9]{32}$"))return false;
            var dir=Path.Combine(baseDir,lines[1]);
            if(!Verify(dir,lines[0]))return false;
            Process.Start(Path.Combine(dir,"Qinling.exe"));
            return true;
        }catch{return false;}
    }
    public static async Task<bool> Install(string url,string hash,string tag,Action<string,long,long> progress){
        if(!IsLater(tag)||!Regex.IsMatch(url,@"^https://github\.com/[A-Za-z0-9-]+/[A-Za-z0-9._-]+/releases/download/"+Regex.Escape(tag)+@"/Qinling-Windows-x64\.zip$"))throw new InvalidDataException("下载地址无效。");
        if(MessageBox.Show("从此 GitHub Release 下载 "+tag+" 并重新启动游戏？\n"+url,"秦岭竞速",MessageBoxButtons.YesNo)!=DialogResult.Yes)return false;
        var folder=Guid.NewGuid().ToString("N");
        var dir=Path.Combine(baseDir,folder);
        using(var client=new HttpClient()){
            client.DefaultRequestHeaders.UserAgent.ParseAdd("QinlingRacing/1");
            client.Timeout=TimeSpan.FromSeconds(30);
            byte[] bytes;
            for(int attempt=0;;attempt++){
                progress(attempt==0?"正在连接 GitHub":"连接中断，正在重新下载",0,0);
                try{
                    using(var response=await client.GetAsync(url,HttpCompletionOption.ResponseHeadersRead)){
                        response.EnsureSuccessStatusCode();
                        if(response.RequestMessage.RequestUri.Scheme!="https")throw new InvalidDataException("下载地址无效。");
                        var total=response.Content.Headers.ContentLength??0;
                        if(total>82000000)throw new InvalidDataException("文件过大。");
                        using(var input=await response.Content.ReadAsStreamAsync())
                        using(var output=new MemoryStream()){
                            var buffer=new byte[65536];var watch=Stopwatch.StartNew();
                            while(true){
                                var read=input.ReadAsync(buffer,0,buffer.Length);
                                using(var timeout=new System.Threading.CancellationTokenSource()){
                                    if(await Task.WhenAny(read,Task.Delay(30000,timeout.Token))!=read)throw new IOException("读取超时。");
                                    timeout.Cancel();
                                }
                                int n=await read;if(n==0)break;
                                if(output.Length+n>82000000)throw new InvalidDataException("文件过大。");
                                output.Write(buffer,0,n);
                                if(watch.ElapsedMilliseconds>=180||output.Length==n){
                                    progress("正在下载",output.Length,total);watch.Restart();
                                }
                            }
                            if(total>0&&output.Length!=total)throw new IOException("下载不完整。");
                            bytes=output.ToArray();
                        }
                    }
                    break;
                }catch(Exception ex){
                    if(attempt>0||!(ex is IOException||ex is HttpRequestException||ex is TaskCanceledException))throw;
                }
                await Task.Delay(1250);
            }
            progress("正在校验并解压",bytes.Length,bytes.Length);
            if(Hash(bytes)!=hash.ToLowerInvariant())throw new InvalidDataException("安装包校验失败。");
            Directory.CreateDirectory(dir);
            using(var zip=new ZipArchive(new MemoryStream(bytes),ZipArchiveMode.Read)){
                foreach(string name in files.Concat(new[]{"release.sig"})){
                    var entry=zip.GetEntry(name);
                    if(entry==null||entry.Length>50000000)throw new InvalidDataException("安装包内容不完整。");
                    var dest=Path.Combine(dir,name);
                    Directory.CreateDirectory(Path.GetDirectoryName(dest));
                    entry.ExtractToFile(dest,false);
                }
            }
        }
        if(!Verify(dir,tag))throw new InvalidDataException("发布签名不匹配。");
        File.WriteAllLines(marker,new[]{tag,folder});
        if(!LaunchLatest())throw new IOException("新版无法启动。");
        return true;
    }
}
