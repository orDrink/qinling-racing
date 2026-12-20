import games.qinling.racing.Room;
import java.io.*;
class Peer {
    public static void main(String[] args)throws Exception{
        Room link=new Room((kind,id,data)->System.out.println(kind+" "+id+" "+data));
        try{
            var reader=new BufferedReader(new InputStreamReader(System.in));
            String row;
            while((row=reader.readLine())!=null){
                String[] cmd=row.split(" ",3);
                if(cmd[0].equals("join"))link.open(cmd[2]);
                if(cmd[0].equals("host"))link.open(null);
                if(cmd[0].equals("stop"))break;
                if(cmd[0].equals("send"))link.send(Integer.parseInt(cmd[1]),cmd[2]);
                if(cmd[0].equals("drop"))link.drop(Integer.parseInt(cmd[1]));
            }
        }finally{link.stop();}
    }
}
