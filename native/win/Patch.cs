using System;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text;
using System.Text.RegularExpressions;

// QR1 can only reconstruct the game page from the bundled, unmodified page.
// The signature covers the version, platform, both hashes and all commands.
sealed class Patch {
    public readonly byte[] Html;
    public readonly string Tag;
    static string Sha(byte[] bytes,int start=0){
        using(var sha=SHA256.Create())
            return BitConverter.ToString(sha.ComputeHash(bytes,start,bytes.Length-start)).Replace("-","").ToLowerInvariant();
    }
    static int Word(BinaryReader reader){return IPAddress.NetworkToHostOrder(reader.ReadInt32());}
    public Patch(byte[] data,byte[] original,X509Certificate2 cert,string baseline,string expected){
        using(var raw=new BinaryReader(new MemoryStream(data))){
            int size=Word(raw);
            if(size<128||size>1024||data.Length>16000000)throw new InvalidDataException();
            var sig=raw.ReadBytes(size);
            var header=new StringBuilder();
            for(int b;(b=raw.ReadByte())!=10;){
                if(header.Length>220||b<32||b>126)throw new InvalidDataException();
                header.Append((char)b);
            }
            var h=header.ToString().Split(' ');
            if(h.Length!=7||h[0]!="QR1"||h[1]!="Windows"||h[2]!=baseline)throw new InvalidDataException();
            Tag=h[3];
            if(!Regex.IsMatch(Tag,@"^v\d{1,4}\.\d{1,3}\.\d{1,3}$")||
                new Version(Tag.Substring(1))<=new Version(baseline.Substring(1))||
                (expected!=null&&expected!=Tag))throw new InvalidDataException();
            var manifest=Encoding.UTF8.GetBytes(Tag+"\n"+Sha(data,4+size)+"  content.bin\n");
            using(var rsa=cert.GetRSAPublicKey()){
                if(!rsa.VerifyData(manifest,sig,HashAlgorithmName.SHA256,RSASignaturePadding.Pkcs1)
                    ||Sha(original)!=h[4])throw new InvalidDataException("增量包签名或基础版本不匹配。");
            }
            int length=int.Parse(h[6]),at=0;
            if(length<1||length>50000000)throw new InvalidDataException();
            Html=new byte[length];
            using(var reader=new BinaryReader(new GZipStream(raw.BaseStream,CompressionMode.Decompress))){
                for(int n;(n=Word(reader))!=0;){
                    if(n>length-at||n<at-length)throw new InvalidDataException();
                    if(n>0){
                        int done=0;
                        while(done<n){
                            int got=reader.Read(Html,at+done,n-done);
                            if(got==0)throw new EndOfStreamException();
                            done+=got;
                        }
                    }else{
                        int pos=Word(reader);
                        if(pos<0||pos>original.Length+n)throw new InvalidDataException();
                        Buffer.BlockCopy(original,pos,Html,at,-n);
                    }
                    at+=Math.Abs(n);
                }
                if(at!=length||reader.BaseStream.ReadByte()!=-1||Sha(Html)!=h[5])throw new InvalidDataException();
            }
        }
    }
}
