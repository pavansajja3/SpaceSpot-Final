require('dotenv').config();
const bcrypt=require('bcryptjs');
const { PutCommand }=require('@aws-sdk/lib-dynamodb');
const { docClient,tables }=require('../src/db/dynamo');
const now=()=>new Date().toISOString();
async function put(user){ await docClient.send(new PutCommand({TableName:tables.users,Item:{...user,passwordHash:await bcrypt.hash(user.password,10),password:undefined,createdAt:now()}})); console.log(`Seeded ${user.role}: ${user.email}`); }
(async()=>{
  await put({id:'seed-superowner',email:'owner@spacespot.com',name:'SpaceSpot Owner',password:'password123',role:'superowner',isApproved:true,status:'active',avatar:'👑'});
  await put({id:'seed-customer',email:'customer@spacespot.com',name:'Demo Customer',password:'password123',role:'customer',isApproved:true,status:'active',avatar:'🏢',customerName:'Demo Customer',spaceName:'Demo Mall',category:'units',address:'Hyderabad',location:'Hyderabad',contactNumber:'9999999999',mailId:'customer@spacespot.com'});
  await put({id:'seed-tenant',email:'tenant@spacespot.com',name:'Demo Tenant',password:'password123',role:'tenant',isApproved:true,status:'active',avatar:'🔑'});
})();
