using System;
class TestPeer {
    static void Main(){
        var link=new Room((kind,id,data)=>Console.WriteLine(kind+" "+id+" "+data));
        try{
            string row;
            while((row=Console.ReadLine())!=null){
                var cmd=row.Split(new[]{' '},3);
                if(cmd[0]=="join")link.Open(cmd[2]);
                if(cmd[0]=="host")link.Open(null);
                if(cmd[0]=="stop")break;
                if(cmd[0]=="send")link.Send(int.Parse(cmd[1]),cmd[2]);
                if(cmd[0]=="drop")link.Drop(int.Parse(cmd[1]));
            }
        }finally{link.Stop();}
    }
}
