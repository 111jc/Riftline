using System;
using System.IO;
using System.Net;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using System.Security.Cryptography;

internal static class ReleaseChannel {
    const int Limit=160*1024*1024;
    const string FileName="Riftline.html";
    public const string NoChannel="尚未配置 GitHub 仓库，当前使用本地版本。";
    internal sealed class Asset {
        public string name{get;set;}
        public string digest{get;set;}
        public int size{get;set;}
        public string browser_download_url{get;set;}
    }
    internal sealed class Release {
        public string tag_name{get;set;}
        public bool draft{get;set;}
        public bool prerelease{get;set;}
        public Asset[] assets{get;set;}
    }
    internal static Version VersionOf(string file) {
        using(var reader=File.OpenText(file)){
            var buf=new char[4096];var header=new string(buf,0,reader.ReadBlock(buf,0,buf.Length));
            var m=Regex.Match(header,"<meta name=\"riftline-version\" content=\"([0-9]+[.][0-9]+[.][0-9]+)\">");
            if(m.Success)return new Version(m.Groups[1].Value);
        }
        return new Version("0.0.0");
    }
    static bool ChannelName(string name){
        return Regex.IsMatch(name,@"\A[a-zA-Z0-9][a-zA-Z0-9-]{0,38}/[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,99}\z")&&!name.Contains("..");
    }
    static HttpWebResponse Open(string uri,int timeout){
        for(int step=0;step<4;step++){
            var url=new Uri(uri);
            if(url.Scheme!="https"||!url.IsDefaultPort||url.UserInfo!=""||
               !(url.Host=="github.com"||url.Host=="api.github.com"||url.Host=="release-assets.githubusercontent.com"||url.Host=="objects.githubusercontent.com"))
                throw new InvalidDataException();
            var request=(HttpWebRequest)WebRequest.Create(url);
            request.Timeout=timeout;request.ReadWriteTimeout=timeout;request.AllowAutoRedirect=false;
            request.UserAgent="Riftline-Desktop/2";request.Accept=step==0&&url.Host=="api.github.com"?"application/vnd.github+json":"application/octet-stream";
            var response=(HttpWebResponse)request.GetResponse();
            if(response.StatusCode==HttpStatusCode.OK)return response;
            using(response){
                if((int)response.StatusCode<300||(int)response.StatusCode>=400)throw new InvalidDataException();
                uri=new Uri(url,response.Headers["Location"]).AbsoluteUri;
            }
        }
        throw new InvalidDataException();
    }
    static void Copy(Stream input,Stream output,long max,int seconds){
        var then=DateTime.UtcNow;
        byte[] buf=new byte[65536];int n;long total=0;
        while((n=input.Read(buf,0,buf.Length))!=0){
            total+=n;
            if(total>max||(DateTime.UtcNow-then).TotalSeconds>seconds)throw new InvalidDataException();
            output.Write(buf,0,n);
        }
    }
    static string Digest(string file){
        using(var src=File.OpenRead(file))
        using(var alg=SHA256.Create())return "sha256:"+BitConverter.ToString(alg.ComputeHash(src)).Replace("-","").ToLowerInvariant();
    }
    static string Apply(string repo,string game,Release release,Func<Asset,Stream> fetch){
        if(!ChannelName(repo))throw new InvalidDataException();
        if(release==null||release.draft||release.prerelease||!Regex.IsMatch(release.tag_name??"",@"\Av?[0-9]+\.[0-9]+\.[0-9]+\z"))
            return "没有符合规则的正式版。";
        var next=new Version(release.tag_name.TrimStart('v'));
        if(next<=VersionOf(game))return "已经是最新版本。";
        var a=(release.assets??new Asset[0]).SingleOrDefault(it=>it.name==FileName);
        var address="https://github.com/"+repo+"/releases/download/"+release.tag_name+"/"+FileName;
        if(a==null||a.size<1||a.size>Limit||!Regex.IsMatch(a.digest??"",@"\Asha256:[0-9a-f]{64}\z")||
           !String.Equals(a.browser_download_url,address,StringComparison.OrdinalIgnoreCase))
            return "发布缺少可信的游戏文件或校验值，已保留当前版本。";
        var temp=game+"."+Guid.NewGuid().ToString("N")+".part";
        try{
            using(var input=fetch(a))
            using(var dst=new FileStream(temp,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                Copy(input,dst,a.size,100);dst.Flush(true);
            }
            if(new FileInfo(temp).Length!=a.size||Digest(temp)!=a.digest||VersionOf(temp)!=next)
                return "下载内容校验失败，已保留当前版本。";
            if(VersionOf(game)>=next)return "已经是最新版本。";
            File.Replace(temp,game,game+".bak");
            return "已安装 "+next.ToString()+"，旧版已备份。";
        }finally{if(File.Exists(temp))File.Delete(temp);}
    }
    internal static string Check(string root,string game){
        try{
            var path=Path.Combine(root,"GitHub.txt");
            if(!File.Exists(path))return NoChannel;
            var repo=File.ReadLines(path).Select(x=>x.Trim()).FirstOrDefault(s=>s.Length>0&&!s.StartsWith("#"));
            if(String.IsNullOrEmpty(repo))return NoChannel;
            if(!ChannelName(repo))return "仓库格式应为 owner/repo。";
            ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
            string json;
            using(var r=Open("https://api.github.com/repos/"+repo+"/releases/latest",4200))
            using(var src=r.GetResponseStream())
            using(var ms=new MemoryStream()){
                Copy(src,ms,2000000,8);json=Encoding.UTF8.GetString(ms.ToArray());
            }
            var info=new JavaScriptSerializer().Deserialize<Release>(json);
            return Apply(repo,game,info,a=>Open(a.browser_download_url,10500).GetResponseStream());
        }catch(WebException){return "暂时无法连接发布源，已保留本地版本。";}
        catch(Exception){return "更新未完成，请检查文件权限或发布格式。";}
    }
    internal static int Test(string dir){
        var folder=Path.Combine(dir,"update-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(folder);
        string game=Path.Combine(folder,"test.html"),asset=Path.Combine(folder,"asset.html");
        var a=new Asset{name=FileName,browser_download_url="https://github.com/sample/game/releases/download/v2.1.0/Riftline.html"};
        var release=new Release{tag_name="v2.1.0",assets=new Asset[]{a}};
        File.WriteAllText(game,"<meta name=\"riftline-version\" content=\"2.0.0\">");
        File.WriteAllText(asset,"<meta name=\"riftline-version\" content=\"2.1.0\">");
        a.size=(int)new FileInfo(asset).Length;
        Func<Asset,Stream> get=x=>File.OpenRead(asset);
        a.digest="sha256:"+new string('0',64);
        Apply("sample/game",game,release,get);
        if(VersionOf(game).Minor!=0)return 1;
        a.digest=Digest(asset);
        var info=new JavaScriptSerializer();
        Apply("sample/game",game,info.Deserialize<Release>(info.Serialize(release)),get);
        if(VersionOf(game).Minor!=1||VersionOf(game+".bak").Minor!=0)return 2;
        release.tag_name="v1.9.0";Apply("sample/game",game,release,get);
        if(VersionOf(game).Major!=2||ChannelName("../../bad"))return 3;
        return 0;
    }
}
