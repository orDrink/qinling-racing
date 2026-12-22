import java.security.*;
import java.nio.file.*;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

class Sign {
  public static void main(String[] args)throws Exception{
    KeyStore store=KeyStore.getInstance("PKCS12");
    char[] pass=System.getenv("QINLING_KEY_PASS").toCharArray();
    Path file=Path.of(System.getenv().getOrDefault("QINLING_KEYSTORE",".private/release.p12"));
    try(var in=Files.newInputStream(file)){store.load(in,pass);}
    Files.write(Path.of(".build","signer.cer"),store.getCertificate("qinling").getEncoded());
    if(args.length==0)return;
    Path root=Path.of(args[0]);
    String s=args[1]+"\n";
    for(int i=2;i<args.length;i++){
      var bytes=Files.readAllBytes(root.resolve(args[i]));
      s+=HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes))+"  "+args[i]+"\n";
    }
    Signature signer=Signature.getInstance("SHA256withRSA");
    signer.initSign((PrivateKey)store.getKey("qinling",pass));
    signer.update(s.getBytes(StandardCharsets.UTF_8));
    Files.write(root.resolve("release.sig"),signer.sign());
  }
}
