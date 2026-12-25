package games.qinling.racing;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.cert.Certificate;
import java.util.zip.GZIPInputStream;

final class Patch {
    static int version(String tag) throws IOException {
        if(!tag.matches("v[0-9]{1,4}[.][0-9]{1,3}[.][0-9]{1,3}"))throw new IOException();
        String[] v=tag.substring(1).split("[.]");
        if(Integer.parseInt(v[0])>2000)throw new IOException();
        return Integer.parseInt(v[0])*1000000+Integer.parseInt(v[1])*1000+Integer.parseInt(v[2]);
    }
    static String sha(byte[] bytes,int start) throws Exception {
        MessageDigest md=MessageDigest.getInstance("SHA-256");
        md.update(bytes,start,bytes.length-start);
        StringBuilder s=new StringBuilder();
        for(byte b:md.digest())s.append(Integer.toHexString((b&255)+256).substring(1));
        return s.toString();
    }
    final byte[] html;
    final String tag;
    // Signed QR1 stream. No path names, executable files or APK changes.
    Patch(byte[] data,byte[] original,Certificate cert,String base,String expected) throws Exception {
        DataInputStream raw=new DataInputStream(new ByteArrayInputStream(data));
        int size=raw.readInt();
        if(size<128||size>1024||data.length>16000000)throw new IOException();
        byte[] sig=new byte[size];
        raw.readFully(sig);
        StringBuilder header=new StringBuilder();
        for(int b;(b=raw.readUnsignedByte())!=10;){
            if(header.length()>220||b<32||b>126)throw new IOException();
            header.append((char)b);
        }
        String[] h=header.toString().split(" ");
        if(h.length!=7||!"QR1".equals(h[0])||!"Android".equals(h[1])||!base.equals(h[2]))throw new IOException();
        tag=h[3];
        if(version(tag)<=version(base)||(expected!=null&&!expected.equals(tag)))throw new IOException();
        Signature verifier=Signature.getInstance("SHA256withRSA");
        verifier.initVerify(cert);
        verifier.update((tag+"\n"+sha(data,size+4)+"  content.bin\n").getBytes(StandardCharsets.UTF_8));
        if(!verifier.verify(sig)||!h[4].equals(sha(original,0)))throw new IOException();
        int length=Integer.parseInt(h[6]);
        if(length<1||length>50000000)throw new IOException();
        html=new byte[length];
        int at=0;
        try(DataInputStream in=new DataInputStream(new GZIPInputStream(raw))){
            for(int n;(n=in.readInt())!=0;){
                if(n>length-at||n<at-length)throw new IOException();
                if(n>0)in.readFully(html,at,n);
                else{
                    int pos=in.readInt();
                    if(pos<0||pos>original.length+n)throw new IOException();
                    System.arraycopy(original,pos,html,at,-n);
                }
                at+=Math.abs(n);
            }
            if(at!=length||in.read()!=-1||!h[5].equals(sha(html,0)))throw new IOException();
        }
    }
}
