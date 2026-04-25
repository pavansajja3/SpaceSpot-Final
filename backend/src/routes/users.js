const router = require('express').Router();
const { ScanCommand, GetCommand, UpdateCommand, DeleteCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, tables } = require('../db/dynamo');
const { authenticate, authorize } = require('../middleware/auth');
router.use(authenticate, authorize('superowner'));
router.get('/', async (req,res)=>{ const r=await docClient.send(new ScanCommand({TableName:tables.users})); res.json((r.Items||[]).map(u=>{delete u.passwordHash; return u;})); });
router.patch('/:email/approve', async (req,res)=>{ const email=decodeURIComponent(req.params.email).toLowerCase(); const r=await docClient.send(new UpdateCommand({TableName:tables.users, Key:{email}, UpdateExpression:'SET isApproved=:a, #s=:s', ExpressionAttributeNames:{'#s':'status'}, ExpressionAttributeValues:{':a':true,':s':'active'}, ReturnValues:'ALL_NEW'})); delete r.Attributes.passwordHash; res.json(r.Attributes); });
router.delete('/:email', async (req,res)=>{ const email=decodeURIComponent(req.params.email).toLowerCase(); if(email===req.user.email) return res.status(400).json({error:'You cannot delete your own account'}); await docClient.send(new DeleteCommand({TableName:tables.users, Key:{email}})); res.json({message:'User deleted'}); });
module.exports = router;
