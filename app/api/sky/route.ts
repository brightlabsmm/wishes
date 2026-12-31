import {env} from 'cloudflare:workers'
const midnight=Date.parse("2027-01-01T00:00:00+06:30")
let cache:{at:number,total:number,events:unknown[],wishes:unknown[]}|undefined
export async function GET(){
 const now=Date.now()
 if(!cache||now-cache.at>1500||cache.at<midnight&&now>=midnight){
 const db=env.DB!
 const [count,rows,shared]=await db.batch([
 db.prepare('select count(*) total from lights where at<=?').bind(now),
 db.prepare('select id,color,at from lights where at<=? and at>? order by at desc limit 80').bind(now,now-15000),
 db.prepare('select id,color,wish from lights where at<=? and wish is not null and hidden=0 order by at desc,rowid desc limit 100').bind(now)])
 cache={at:now,total:Number(count.results[0].total),events:rows.results,wishes:shared.results}
 }
 return Response.json({...cache,now},{headers:{'Cache-Control':'no-store'}})
}
const bad=()=>new Response(null,{status:400})
export async function POST(req:Request){
 if(req.headers.get("content-type")!=="application/json"||Number(req.headers.get('content-length'))>2400)return bad()
 const {id,color,later,wish,report}=await req.json().catch(()=>null)??{}
 if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))return bad()
 if(report===true){
 await env.DB!.prepare('update lights set hidden=1 where id=? and wish is not null').bind(id).run()
 cache=undefined
 return Response.json({ok:true})
 }
 if(!Number.isInteger(color)||color<0||color>4||typeof later!=='boolean')return bad()
 if(wish!==undefined&&(typeof wish!=='string'||!wish.trim()||wish.length>200))return bad()
 const at=later?Math.max(midnight,Date.now()):Date.now()
 await env.DB!.prepare('insert or ignore into lights(id,color,at,wish) values(?,?,?,?)').bind(id,color,at,wish?.trim()??null).run()
 cache=undefined
 return Response.json({at})
}
