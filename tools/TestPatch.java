package games.qinling.racing;
import java.io.*;
import java.nio.file.*;
import java.security.cert.*;
import java.util.Arrays;

class TestPatch {
    public static void main(String[] args)throws Exception {
        Certificate cert=CertificateFactory.getInstance("X.509").generateCertificate(new FileInputStream(".build/signer.cer"));
        byte[] packet=Files.readAllBytes(Path.of("Android.qpatch")),source=Files.readAllBytes(Path.of("Android.html"));
        Patch patch=new Patch(packet,source,cert,"v1.3.1","v1.3.3");
        if(!Arrays.equals(patch.html,Files.readAllBytes(Path.of("Android.next"))))throw new AssertionError();
        for(int i=0;i<4;i++){
            byte[] test=packet.clone();
            if(i==0)test[9]^=1;
            if(i==1)test[test.length-1]^=1;
            if(i==2)source[23]^=1;
            try{
                new Patch(test,source,cert,"v1.3.1",i==3?"v1.3.2":null);
                throw new AssertionError("Accepted invalid patch "+i);
            }catch(IOException expected){}
            if(i==2)source[23]^=1;
        }
        System.out.println("Android signed delta and rejection tests passed");
    }
}
