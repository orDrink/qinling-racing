using System;
using System.IO;
using System.Linq;
using System.Security.Cryptography.X509Certificates;

class TestPatch {
    static void Main(){
        var cert=new X509Certificate2(".build/signer.cer");
        var packet=File.ReadAllBytes("Windows.qpatch");
        var source=File.ReadAllBytes("Windows.html");
        var patch=new Patch(packet,source,cert,"v1.3.1","v1.3.3");
        if(!patch.Html.SequenceEqual(File.ReadAllBytes("Windows.next")))throw new Exception();
        for(int i=0;i<4;i++){
            var test=(byte[])packet.Clone();
            if(i==0)test[9]^=1;
            if(i==1)test[test.Length-1]^=1;
            if(i==2)source[23]^=1;
            try{
                new Patch(test,source,cert,"v1.3.1",i==3?"v1.3.2":null);
                throw new Exception("Accepted invalid patch "+i);
            }catch(InvalidDataException){}
            if(i==2)source[23]^=1;
        }
        Console.WriteLine("Windows signed delta and rejection tests passed");
    }
}
