# SpaceSpot AWS Deployment

## Services used
- EC2: runs Node/Express backend and serves React build.
- DynamoDB: users, spaces, units, bookings, notifications.
- S3: optional document uploads using `S3_BUCKET`.
- IAM Role: attach to EC2 with DynamoDB and S3 permissions.
- Cognito SSO: placeholders are included. Fill Cognito variables in `.env`.
- Lambda: sample Lambda included in `lambdas/create-superowner`.

## EC2 commands
```bash
sudo apt update
sudo apt install -y nodejs npm nginx unzip git
sudo npm install -g pm2
unzip spacespot-aws-ready.zip
cd spacespot-aws-ready/backend
cp .env.example .env
nano .env
npm install
npm run create-tables
npm run seed
cd ../frontend
npm install
npm run build
cd ../backend
pm2 start src/index.js --name spacespot
pm2 save
pm2 startup
```

## Nginx
```nginx
server {
    listen 80;
    server_name YOUR_EC2_PUBLIC_IP_OR_DOMAIN;
    location / {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
    }
}
```

## IAM role permissions
For quick testing attach these managed policies to the EC2 role:
- AmazonDynamoDBFullAccess
- AmazonS3FullAccess

For production, replace them with least-privilege policies for only your tables and bucket.

## S3 documents
Create an S3 bucket and set:
```env
S3_BUCKET=your-bucket-name
```
If `S3_BUCKET` is empty, document upload returns a local placeholder URL.

## Cognito SSO
Create a Cognito User Pool and App Client, then set:
```env
COGNITO_DOMAIN=https://your-domain.auth.ap-south-1.amazoncognito.com
COGNITO_CLIENT_ID=your_app_client_id
COGNITO_REDIRECT_URI=http://YOUR_DOMAIN_OR_IP/api/auth/sso/callback
```
The project includes the login redirect endpoint. Add token exchange logic before production SSO use.

## Seed login credentials
Run:
```bash
cd backend
npm run create-tables
npm run seed
```
Then login with:
- Superowner: `owner@spacespot.com` / `password123`
- Customer: `customer@spacespot.com` / `password123`
- Tenant: `tenant@spacespot.com` / `password123`

## Important rules implemented
- Public home page has search and location filter.
- Public users can view active spaces and units.
- Clicking unit without login opens login flow.
- Unknown users cannot create superowner accounts.
- Existing superowner can create new superowner accounts.
- Superowner can delete spaces and user accounts.
- Superowner cannot create spaces or directly edit/delete units through UI.
- Customer can create/update spaces and upload/replace documents.
- Superowner dashboard has monthly sales bar graph.
