package games.qinling.racing;
import java.io.*;
import java.net.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.nio.charset.StandardCharsets;

public final class Room {
    public interface Events { void event(String type, int id, String data); }
    private final Events events;
    private final Map<Integer,Peer> clients=new ConcurrentHashMap<>();
    private final AtomicInteger serial=new AtomicInteger();
    private volatile ServerSocket server;
    private volatile boolean stopped;
    public Room(Events sink){events=sink;}
    public void open(String address) {
        new Thread(()->{
            try {
                if(address==null){
                    server=new ServerSocket();
                    server.setReuseAddress(true);
                    server.bind(new InetSocketAddress("0.0.0.0",38107),6);
                    List<String> ips=new ArrayList<>();
                    for(NetworkInterface nic:Collections.list(NetworkInterface.getNetworkInterfaces())){
                        if(!nic.isUp())continue;
                        for(InetAddress ip:Collections.list(nic.getInetAddresses()))
                            if(ip instanceof Inet4Address&&!ip.isLoopbackAddress()&&!ip.isLinkLocalAddress())ips.add(ip.getHostAddress());
                    }
                    if(stopped){server.close();return;}
                    events.event("listen",0,String.join(",",ips));
                    while(!stopped){
                        Socket s=server.accept();
                        if(clients.size()>=6)s.close();else attach(s);
                    }
                }else{
                    if(!address.matches("[0-9]{1,3}(\\.[0-9]{1,3}){3}"))throw new IOException();
                    Socket s=new Socket();
                    try{s.connect(new InetSocketAddress(address,38107),7000);attach(s);}
                    catch(IOException e){s.close();throw e;}
                }
            }catch(Exception e){if(!stopped)events.event("error",0,"");stop();}
        },"Qinling-link").start();
    }
    private synchronized void attach(Socket s)throws IOException{
        if(stopped){s.close();return;}
        int id=serial.incrementAndGet();
        s.setTcpNoDelay(true);s.setSoTimeout(14000);
        Peer p=new Peer(id,s);
        clients.put(id,p);
        events.event("connected",id,"");
        new Thread(p::read,"Qinling-rx").start();
        new Thread(p::write,"Qinling-tx").start();
    }
    public void send(int id,String line){
        Peer p=clients.get(id);
        if(p!=null&&(line.length()>4096||!p.q.offer(line)))drop(id);
    }
    public void drop(int id){
        Peer p=clients.remove(id);
        if(p!=null){
            try{p.socket.close();}catch(IOException ignored){}
            p.q.clear();p.q.offer("");
            if(!stopped)events.event("down",id,"");
        }
    }
    public synchronized void stop(){
        stopped=true;
        try{if(server!=null)server.close();}catch(IOException ignored){}
        for(int id:clients.keySet())drop(id);
    }
    private class Peer{
        final int id;final Socket socket;
        final BlockingQueue<String> q=new ArrayBlockingQueue<>(32);
        Peer(int i,Socket s){id=i;socket=s;}
        void read(){
            try(BufferedInputStream in=new BufferedInputStream(socket.getInputStream())){
                StringBuilder b=new StringBuilder();
                int count=0;long window=System.nanoTime();
                while(!stopped){
                    int c=in.read();if(c<0)break;
                    if(c==10){
                        if(System.nanoTime()-window>1000000000L){window=System.nanoTime();count=0;}
                        if(++count>50||b.length()==0)break;
                        events.event("data",id,b.toString());b.setLength(0);
                    }else if(c<32||c>126||b.length()>=4096)break;
                    else b.append((char)c);
                }
            }catch(Exception ignored){}finally{drop(id);}
        }
        void write(){
            try(OutputStream out=socket.getOutputStream()){
                while(!stopped){
                    String s=q.take();
                    if(s.isEmpty())break;
                    out.write((s+"\n").getBytes(StandardCharsets.US_ASCII));
                }
            }catch(Exception ignored){}finally{drop(id);}
        }
    }
}
