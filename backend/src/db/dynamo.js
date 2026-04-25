const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient } = require('@aws-sdk/lib-dynamodb');
require('dotenv').config();
const client = new DynamoDBClient({ region: process.env.AWS_REGION || 'ap-south-1' });
const docClient = DynamoDBDocumentClient.from(client, { marshallOptions: { removeUndefinedValues: true } });
const tables = {
  users: process.env.DYNAMODB_TABLE_USERS || 'spacespot_users',
  spaces: process.env.DYNAMODB_TABLE_SPACES || 'spacespot_spaces',
  units: process.env.DYNAMODB_TABLE_UNITS || 'spacespot_units',
  bookings: process.env.DYNAMODB_TABLE_BOOKINGS || 'spacespot_bookings',
  notifications: process.env.DYNAMODB_TABLE_NOTIFICATIONS || 'spacespot_notifications'
};
module.exports = { docClient, tables };
