const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand } = require('@aws-sdk/lib-dynamodb');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));
exports.handler = async (event) => {
  const body = typeof event.body === 'string' ? JSON.parse(event.body || '{}') : (event.body || event);
  const email = String(body.email || '').toLowerCase();
  if (!email || !body.name || !body.password) return { statusCode: 400, body: JSON.stringify({ error: 'name, email and password required' }) };
  const item = { id: crypto.randomUUID(), email, name: body.name, role: 'superowner', isApproved: true, status: 'active', avatar: '👑', createdAt: new Date().toISOString(), passwordHash: await bcrypt.hash(body.password, 10) };
  await client.send(new PutCommand({ TableName: process.env.DYNAMODB_TABLE_USERS || 'spacespot_users', Item: item }));
  delete item.passwordHash;
  return { statusCode: 201, body: JSON.stringify({ message: 'Superowner created', user: item }) };
};
