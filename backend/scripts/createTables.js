require('dotenv').config();
const { DynamoDBClient, CreateTableCommand, DescribeTableCommand } = require('@aws-sdk/client-dynamodb');
const { tables } = require('../src/db/dynamo');
const client = new DynamoDBClient({ region: process.env.AWS_REGION || 'ap-south-1' });
async function ensure(TableName, keyName) {
  try { await client.send(new DescribeTableCommand({ TableName })); console.log(`Exists: ${TableName}`); return; } catch {}
  await client.send(new CreateTableCommand({ TableName, BillingMode:'PAY_PER_REQUEST', AttributeDefinitions:[{AttributeName:keyName,AttributeType:'S'}], KeySchema:[{AttributeName:keyName,KeyType:'HASH'}] }));
  console.log(`Created: ${TableName}`);
}
(async()=>{ await ensure(tables.users,'email'); await ensure(tables.spaces,'id'); await ensure(tables.units,'id'); await ensure(tables.bookings,'id'); await ensure(tables.notifications,'id'); })().catch(e=>{console.error(e);process.exit(1)});
