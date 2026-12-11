import nodemailer from 'nodemailer';
import {z} from 'zod';
export const runtime='nodejs';
const schema=z.object({name:z.string().trim().min(2).max(100),email:z.string().trim().email().max(254),language:z.enum(['hy','ru','en','fr','tr']),level:z.enum(['beginner','basic','intermediate']),locale:z.enum(['hy','ru','en']),message:z.string().trim().max(2000).optional().default(''),consent:z.literal(true),website:z.string().max(200).optional()});
// Best-effort per-process throttle. Use a shared rate-limit store for multi-instance deployments.
const attempts=new Map<string,{count:number;until:number}>();
export async function POST(request:Request){
 const origin=request.headers.get('origin');if(origin&&origin!==new URL(request.url).origin&&origin!==process.env.SITE_URL)return Response.json({error:'Forbidden'},{status:403});
 const raw=await request.text();if(raw.length>12000)return Response.json({error:'Too large'},{status:413});
 let value;try{value=JSON.parse(raw);}catch{return Response.json({error:'Invalid JSON'},{status:400});}
 const parsed=schema.safeParse(value);if(!parsed.success)return Response.json({error:'Invalid submission'},{status:400});
 const d=parsed.data;if(d.website)return Response.json({ok:true});
 const now=Date.now();for(const [key,entry]of attempts){if(entry.until<now)attempts.delete(key);}
 const key=d.email.toLowerCase();const previous=attempts.get(key);if(previous&&previous.count>=3)return Response.json({error:'Try later'},{status:429});
 attempts.set(key,{count:(previous?.count??0)+1,until:previous?.until??now+600000});
 const {SMTP_HOST,SMTP_PORT,SMTP_USER,SMTP_PASS,SMTP_FROM,SMTP_TO}=process.env;
 if(!SMTP_HOST||!SMTP_FROM||!SMTP_TO)return Response.json({error:'Email service unavailable'},{status:503});
 const port=Number(SMTP_PORT||587);if(!Number.isInteger(port)||port<1||port>65535)return Response.json({error:'Email service unavailable'},{status:503});
 try{
 const transport=nodemailer.createTransport({host:SMTP_HOST,port,secure:port===465,requireTLS:process.env.SMTP_REQUIRE_TLS!=='false',auth:SMTP_USER?{user:SMTP_USER,pass:SMTP_PASS}:undefined,connectionTimeout:10000,socketTimeout:15000});
 await transport.sendMail({from:SMTP_FROM,to:SMTP_TO,replyTo:d.email,subject:`LUMA: новая заявка / ${d.language.toUpperCase()}`,text:`Имя: ${d.name}\nEmail: ${d.email}\nЯзык: ${d.language}\nУровень: ${d.level}\nЯзык сайта: ${d.locale}\n\n${d.message}\n\nСогласие на обработку заявки: да`});
 return Response.json({ok:true});
 }catch{console.error('SMTP delivery failed');return Response.json({error:'Email delivery failed'},{status:502});}
}
