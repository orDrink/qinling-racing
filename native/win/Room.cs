using System;
using System.Net;
using System.Net.Sockets;
using System.Net.NetworkInformation;
using System.Collections.Concurrent;
using System.Text;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using System.IO;

public sealed class Room {
    readonly Action<string,int,string> emit;
    readonly ConcurrentDictionary<int,Peer> peers = new ConcurrentDictionary<int,Peer>();
    TcpListener listener;
    int serial;
    volatile bool stopped;
    public Room(Action<string,int,string> sink){emit=sink;}
    public void Open(string address){
        Task.Run(async delegate {
            try{
                if(address==null){
                    listener=new TcpListener(IPAddress.Any,38107);
                    listener.ExclusiveAddressUse=true;
                    listener.Start(6);
                    if(stopped){listener.Stop();return;}
                    var ips=NetworkInterface.GetAllNetworkInterfaces().Where(x=>x.OperationalStatus==OperationalStatus.Up)
                        .SelectMany(x=>x.GetIPProperties().UnicastAddresses).Select(u=>u.Address)
                        .Where(ip=>ip.AddressFamily==AddressFamily.InterNetwork&&!IPAddress.IsLoopback(ip))
                        .Select(ip=>ip.ToString()).Where(s=>!s.StartsWith("169.254.")).Distinct();
                    emit("listen",0,string.Join(",",ips));
                    while(!stopped){
                        var client=await listener.AcceptTcpClientAsync();
                        if(peers.Count>=6)client.Close();else Attach(client);
                    }
                }else{
                    var ip=IPAddress.Parse(address);
                    if(ip.AddressFamily!=AddressFamily.InterNetwork)throw new IOException();
                    var client=new TcpClient();
                    try{
                        var connect=client.ConnectAsync(ip,38107);
                        if(await Task.WhenAny(connect,Task.Delay(7000))!=connect)throw new TimeoutException();
                        await connect;
                        Attach(client);
                    }catch{client.Close();throw;}
                }
            }catch{if(!stopped)emit("error",0,"");Stop();}
        });
    }
    sealed class Peer{
        internal TcpClient client;
        internal BlockingCollection<string> queue=new BlockingCollection<string>(32);
    }
    public void Drop(int id){
        Peer p;
        if(peers.TryRemove(id,out p)){
            p.queue.CompleteAdding();p.client.Close();
            if(!stopped)emit("down",id,"");
        }
    }
    public void Send(int id,string data){
        Peer p;
        try{if(peers.TryGetValue(id,out p)&&(data.Length>4096||!p.queue.TryAdd(data)))Drop(id);}
        catch(InvalidOperationException){}
    }
    public void Stop(){
        stopped=true;
        if(listener!=null)listener.Stop();
        foreach(int id in peers.Keys)Drop(id);
    }
    void Attach(TcpClient c){
        int id=Interlocked.Increment(ref serial);
        c.NoDelay=true;c.ReceiveTimeout=14000;c.SendTimeout=4000;
        var p=new Peer{client=c};peers[id]=p;
        if(stopped){Drop(id);return;}
        emit("connected",id,"");
        Task.Run(delegate{
            try{
                var stream=c.GetStream();
                foreach(var s in p.queue.GetConsumingEnumerable()){
                    var bytes=Encoding.ASCII.GetBytes(s+"\n");
                    stream.Write(bytes,0,bytes.Length);
                }
            }catch{}finally{Drop(id);}
        });
        Task.Run(delegate{
            try{
                var input=new BufferedStream(c.GetStream(),4096);
                var b=new StringBuilder();
                var sw=System.Diagnostics.Stopwatch.StartNew();int count=0;
                while(!stopped){
                    int v=input.ReadByte();
                    if(v<0)break;
                    if(v==10){
                        if(sw.ElapsedMilliseconds>1000){sw.Restart();count=0;}
                        if(++count>50||b.Length==0)break;
                        emit("data",id,b.ToString());b.Clear();
                    }else if(v<32||v>126||b.Length>=4096)break;
                    else b.Append((char)v);
                }
            }catch{}finally{Drop(id);}
        });
    }
}
