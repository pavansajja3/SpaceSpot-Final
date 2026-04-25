const router=require('express').Router();
const { ScanCommand }=require('@aws-sdk/lib-dynamodb');
const { docClient,tables }=require('../db/dynamo');
const { authenticate, authorize }=require('../middleware/auth');
router.use(authenticate, authorize('superowner'));
router.get('/monthly-sales', async (req,res)=>{ const r=await docClient.send(new ScanCommand({TableName:tables.bookings})); const map={}; for(const b of r.Items||[]){ const m=(b.createdAt||new Date().toISOString()).slice(0,7); map[m]=(map[m]||0)+Number(b.total||0); } res.json(Object.entries(map).sort().map(([month,total])=>({month,total}))); });
module.exports=router;
