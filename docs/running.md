# Running locally and deploying

## Backend

Create `forge-backend/.env`:

```env
PORT=8000
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>/<database>
JWT_SECRET=<long-random-string>
CLIENT_URL=http://localhost:5173
```

Run `npm install` then `npm run dev`. Confirm `http://localhost:8000/api/health`.

## Frontend

Create `forge_frontend/.env.local`:

```env
VITE_API_URL=http://localhost:8000
```

Run `npm install` then `npm run dev`, and open `http://localhost:5173`.

Deploy the backend with its Mongo/JWT/client URL variables and deploy the frontend with `VITE_API_URL` set to the backend origin (without `/api`). Never commit environment files or tokens.
