const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuid } = require('uuid');
const { GetCommand, PutCommand, ScanCommand } = require('@aws-sdk/lib-dynamodb');
const { docClient, tables } = require('../db/dynamo');
const { authenticate, authorize } = require('../middleware/auth');

const sign = (u) => jwt.sign({ id:u.id, email:u.email, role:u.role, name:u.name }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
const publicUser = (u) => { const x={...u}; delete x.passwordHash; return x; };

router.post('/register', async (req,res)=>{
  try {
    const { name,email,password,role='tenant', phone, customerName, spaceName, category, address, location, contactNumber, mailId } = req.body;
    if (!name || !email || !password) return res.status(400).json({error:'Name, email and password are required'});
    if (!['tenant','customer'].includes(role)) return res.status(400).json({error:'Public registration only allows tenant/customer. Superowner must create superowner accounts.'});
    if (role === 'customer') {
      const missing = [];
      if (!customerName) missing.push('Name of Customer'); if (!spaceName) missing.push('Name of Space'); if (!category) missing.push('Category'); if (!address) missing.push('Address'); if (!location) missing.push('Location'); if (!contactNumber) missing.push('Contact number'); if (!mailId && !email) missing.push('Mail ID');
      if (missing.length) return res.status(400).json({error:`Missing customer required fields: ${missing.join(', ')}`});
    }
    const normalizedEmail = email.toLowerCase();
    const existing = await docClient.send(new GetCommand({ TableName: tables.users, Key: { email: normalizedEmail } }));
    if (existing.Item) return res.status(409).json({error:'Email already registered'});
    const user = { id: uuid(), email: normalizedEmail, name, role, phone: phone || contactNumber || '', status:'pending', isApproved:false, avatar: role==='customer'?'🏢':'🔑', customerName, spaceName, category, address, location, contactNumber, mailId: mailId || normalizedEmail, createdAt:new Date().toISOString(), passwordHash: await bcrypt.hash(password, 10) };
    await docClient.send(new PutCommand({ TableName: tables.users, Item: user }));
    res.status(201).json({ message:'Registration submitted. Waiting for Super Owner approval.', user: publicUser(user) });
  } catch(e) { console.error(e); res.status(500).json({error:'Registration failed'}); }
});

router.post('/login', async (req,res)=>{
  try {
    const { email,password } = req.body;
    const result = await docClient.send(new GetCommand({ TableName: tables.users, Key: { email: String(email||'').toLowerCase() } }));
    const user = result.Item;
    if (!user || !(await bcrypt.compare(password||'', user.passwordHash||''))) return res.status(401).json({error:'Invalid email or password'});
    if (user.status !== 'active' || user.isApproved !== true) return res.status(403).json({error:'Your account is waiting for Super Owner approval'});
    res.json({ token: sign(user), user: publicUser(user) });
  } catch(e) { console.error(e); res.status(500).json({error:'Login failed'}); }
});

router.post('/superowner', authenticate, authorize('superowner'), async (req,res)=>{
  try {
    const { name,email,password,phone } = req.body;
    if (!name || !email || !password) return res.status(400).json({error:'name, email and password required'});
    const normalizedEmail = email.toLowerCase();
    const existing = await docClient.send(new GetCommand({ TableName: tables.users, Key: { email: normalizedEmail } }));
    if (existing.Item) return res.status(409).json({error:'Email already registered'});
    const user = { id:uuid(), email:normalizedEmail, name, role:'superowner', phone:phone||'', status:'active', isApproved:true, avatar:'👑', createdBy:req.user.email, createdAt:new Date().toISOString(), passwordHash: await bcrypt.hash(password,10) };
    await docClient.send(new PutCommand({ TableName: tables.users, Item:user }));
    res.status(201).json({message:'Superowner created', user:publicUser(user)});
  } catch(e) { console.error(e); res.status(500).json({error:'Failed to create superowner'}); }
});

router.get('/me', authenticate, async (req,res)=>{
  const result = await docClient.send(new GetCommand({ TableName: tables.users, Key: { email: req.user.email } }));
  if (!result.Item) return res.status(404).json({error:'User not found'});
  res.json(publicUser(result.Item));
});

router.get('/sso/login', (req,res)=>{
  const { COGNITO_DOMAIN, COGNITO_CLIENT_ID, COGNITO_REDIRECT_URI } = process.env;
  if (!COGNITO_DOMAIN || !COGNITO_CLIENT_ID || !COGNITO_REDIRECT_URI) return res.status(501).json({error:'Cognito SSO is not configured. Fill COGNITO_DOMAIN, COGNITO_CLIENT_ID and COGNITO_REDIRECT_URI in .env'});
  const url = `${COGNITO_DOMAIN}/oauth2/authorize?client_id=${COGNITO_CLIENT_ID}&response_type=code&scope=email+openid+profile&redirect_uri=${encodeURIComponent(COGNITO_REDIRECT_URI)}`;
  res.redirect(url);
});
router.get('/sso/callback', (req,res)=> res.send('Cognito callback reached. Connect token exchange here after adding Cognito App Client secret settings.'));
module.exports = router;
