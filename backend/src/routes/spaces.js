const router = require('express').Router();
const multer = require('multer');
const { v4: uuid } = require('uuid');
const { ScanCommand, GetCommand, PutCommand, UpdateCommand, DeleteCommand } = require('@aws-sdk/lib-dynamodb');
const { S3Client, PutObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { docClient, tables } = require('../db/dynamo');
const { authenticate, authorize } = require('../middleware/auth');
const upload = multer({ storage: multer.memoryStorage(), limits:{fileSize:10*1024*1024} });
const s3 = new S3Client({ region: process.env.AWS_REGION || 'ap-south-1' });

router.get('/public', async (req,res)=>{
  const { q='', location='' } = req.query;
  const r=await docClient.send(new ScanCommand({TableName:tables.spaces}));
  const needle=String(q).toLowerCase(), loc=String(location).toLowerCase();
  const items=(r.Items||[]).filter(s=>s.status==='active' && s.ownerApproved===true).filter(s=> !needle || [s.name,s.category,s.type,s.address,s.location].join(' ').toLowerCase().includes(needle)).filter(s=> !loc || String(s.location||'').toLowerCase().includes(loc));
  res.json(items);
});
router.use(authenticate);
router.get('/', async (req,res)=>{
  const r=await docClient.send(new ScanCommand({TableName:tables.spaces}));
  let items=r.Items||[];
  if(req.user.role==='customer') items=items.filter(s=>s.customerEmail===req.user.email);
  if(req.user.role==='tenant') items=items.filter(s=>s.status==='active' && s.ownerApproved===true);
  res.json(items);
});
router.post('/', authorize('customer'), async (req,res)=>{
  const { name, category, address, location, contactNumber, mailId, description, googleMapsUrl }=req.body;
  const missing=[]; if(!name)missing.push('Name of Space'); if(!category)missing.push('Category'); if(!address)missing.push('Address'); if(!location)missing.push('Location'); if(!contactNumber)missing.push('Contact number'); if(!mailId)missing.push('Mail ID');
  if(missing.length) return res.status(400).json({error:`Missing: ${missing.join(', ')}`});
  const item={ id:uuid(), name, category, type:category, address, location, contactNumber, mailId, description:description||'', googleMapsUrl:googleMapsUrl||'', customerEmail:req.user.email, status:'pending', ownerApproved:false, documents:[], createdAt:new Date().toISOString() };
  await docClient.send(new PutCommand({TableName:tables.spaces, Item:item})); res.status(201).json(item);
});
router.patch('/:id', authorize('customer'), async (req,res)=>{
  const existing=await docClient.send(new GetCommand({TableName:tables.spaces,Key:{id:req.params.id}}));
  if(!existing.Item) return res.status(404).json({error:'Space not found'});
  if(existing.Item.customerEmail!==req.user.email) return res.status(403).json({error:'Access denied'});
  const allowed=['name','category','address','location','contactNumber','mailId','description','googleMapsUrl'];
  const names={}, vals={}; let sets=[]; allowed.forEach(k=>{ if(req.body[k]!==undefined){ names['#'+k]=k; vals[':'+k]=req.body[k]; sets.push(`#${k}=:${k}`); }});
  if(!sets.length) return res.json(existing.Item);
  const r=await docClient.send(new UpdateCommand({TableName:tables.spaces,Key:{id:req.params.id},UpdateExpression:'SET '+sets.join(', '),ExpressionAttributeNames:names,ExpressionAttributeValues:vals,ReturnValues:'ALL_NEW'})); res.json(r.Attributes);
});
router.patch('/:id/approve', authorize('superowner'), async (req,res)=>{ const r=await docClient.send(new UpdateCommand({TableName:tables.spaces,Key:{id:req.params.id},UpdateExpression:'SET ownerApproved=:a, #s=:s',ExpressionAttributeNames:{'#s':'status'},ExpressionAttributeValues:{':a':true,':s':'active'},ReturnValues:'ALL_NEW'})); res.json(r.Attributes); });
router.delete('/:id', authorize('superowner'), async (req,res)=>{ await docClient.send(new DeleteCommand({TableName:tables.spaces,Key:{id:req.params.id}})); res.json({message:'Space deleted. Units are not directly modified by superowner.'}); });
router.post('/:id/documents', authorize('customer'), upload.single('document'), async (req,res)=>{
  const existing=await docClient.send(new GetCommand({TableName:tables.spaces,Key:{id:req.params.id}}));
  if(!existing.Item) return res.status(404).json({error:'Space not found'});
  if(existing.Item.customerEmail!==req.user.email) return res.status(403).json({error:'Access denied'});
  if(!req.file) return res.status(400).json({error:'document file required'});
  const key=`spaces/${req.params.id}/${Date.now()}-${req.file.originalname.replace(/[^a-zA-Z0-9._-]/g,'_')}`;
  let url=`/local-upload-placeholder/${key}`;
  if(process.env.S3_BUCKET){ await s3.send(new PutObjectCommand({Bucket:process.env.S3_BUCKET, Key:key, Body:req.file.buffer, ContentType:req.file.mimetype})); url=`s3://${process.env.S3_BUCKET}/${key}`; }
  const docs=[...(existing.Item.documents||[]),{name:req.file.originalname,key,url,uploadedAt:new Date().toISOString()}];
  const r=await docClient.send(new UpdateCommand({TableName:tables.spaces,Key:{id:req.params.id},UpdateExpression:'SET documents=:d',ExpressionAttributeValues:{':d':docs},ReturnValues:'ALL_NEW'})); res.json(r.Attributes);
});
module.exports = router;
