const { neon } = require('@neondatabase/serverless');
const allowed = new Set(['New','Contacted','Requirement Collected','Quotation Sent','Advance Received','In Development','Completed','Lost']);
function clean(v,n=1000){return String(v??'').trim().slice(0,n)}
function authorized(req){const key=process.env.DIGITAL_ADMIN_KEY;return !!key && req.headers.authorization===`Bearer ${key}`;}
async function db(){if(!process.env.DATABASE_URL)throw new Error('DATABASE_URL is not configured');const sql=neon(process.env.DATABASE_URL);await sql`CREATE TABLE IF NOT EXISTS digital_demo_leads (id BIGSERIAL PRIMARY KEY,name TEXT NOT NULL,business TEXT NOT NULL,industry TEXT NOT NULL,phone TEXT NOT NULL,location TEXT,requirements TEXT,demo TEXT,source TEXT,status TEXT NOT NULL DEFAULT 'New',created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`;return sql;}
module.exports=async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 try{
  const sql=await db();
  if(req.method==='POST'){
   const d=req.body||{};
   const name=clean(d.name,100),business=clean(d.business,120),industry=clean(d.industry,40),phone=clean(d.phone,20);
   if(!name||!business||!industry||!phone)return res.status(400).json({error:'Required fields missing'});
   if(!/^[0-9+ -]{10,16}$/.test(phone))return res.status(400).json({error:'Invalid phone'});
   const rows=await sql`INSERT INTO digital_demo_leads(name,business,industry,phone,location,requirements,demo,source) VALUES(${name},${business},${industry},${phone},${clean(d.location,120)},${clean(d.requirements,1000)},${clean(d.demo,40)},${clean(d.source,80)}) RETURNING id`;
   return res.status(201).json({ok:true,id:rows[0].id});
  }
  if(!authorized(req))return res.status(401).json({error:'Unauthorized'});
  if(req.method==='GET'){const rows=await sql`SELECT id,name,business,industry,phone,location,requirements,demo,source,status,created_at FROM digital_demo_leads ORDER BY created_at DESC LIMIT 500`;return res.status(200).json(rows);}
  if(req.method==='PATCH'){const d=req.body||{},id=Number(d.id),status=clean(d.status,40);if(!Number.isInteger(id)||id<1||!allowed.has(status))return res.status(400).json({error:'Invalid update'});await sql`UPDATE digital_demo_leads SET status=${status} WHERE id=${id}`;return res.status(200).json({ok:true});}
  res.setHeader('Allow','GET, POST, PATCH');return res.status(405).json({error:'Method not allowed'});
 }catch(e){console.error('digital-leads API:',e);return res.status(500).json({error:'Server/database configuration error'});}
};