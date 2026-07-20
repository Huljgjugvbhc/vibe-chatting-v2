# Deployment Guide

This project is a full-stack TypeScript application with a React frontend and an Express backend. It supports both in-memory storage (for quick setup) and PostgreSQL (for persistence).

## Option 1: Render (Recommended Free Tier)

Render is one of the easiest ways to deploy for free.

### Step 1: Prepare your Code
Ensure your code is pushed to a GitHub repository.

### Step 2: Create a Web Service
1. Log in to [Render](https://render.com).
2. Click **New +** and select **Web Service**.
3. Connect your GitHub repository.
4. Set the following configurations:
   - **Runtime**: `Node`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm run start`
5. Click **Advanced** and add the following Environment Variables:
   - `NODE_ENV`: `production`
   - `PORT`: `10000` (Render's default)
   - `DATABASE_URL`: (Optional) Your Neon PostgreSQL connection string.

### Step 3: Set up Database (Optional)
If you want your chat rooms and messages to persist after a restart:
1. Go to [Neon.tech](https://neon.tech) and create a free PostgreSQL database.
2. Copy the **Connection String**.
3. Add it as the `DATABASE_URL` environment variable in your Render settings.

---

## Option 2: Railway (Free Trial)

Railway offers a great developer experience and simple setup.

1. Connect your GitHub repo to [Railway](https://railway.app).
2. Railway will automatically detect the `Dockerfile` and build the project.
3. Add a PostgreSQL database to your project in the Railway dashboard if needed.
4. Railway will automatically inject the `PORT` and `DATABASE_URL`.

---

## Option 3: Replit (Already Configured)

This project is already set up for Replit.
1. Import your code into a Replit repl.
2. Click the **Run** button.
3. Replit uses the configuration in `.replit` to build and start the app.
4. For persistent storage on Replit, add a PostgreSQL database via the "Tools" sidebar.

---

## Important Notes for WebRTC (Voice Calls)

- **HTTPS is Required**: Voice calls (WebRTC) require a secure connection (HTTPS). Most deployment platforms (Render, Railway, Replit) provide this automatically.
- **NAT Traversal**: The app uses Google's public STUN servers for NAT traversal. This should work in most home/office networks. For enterprise environments, you might need a TURN server.

## Local Production Test

To test the production build locally:

```bash
npm run build
npm run start
```

Your app will be available at `http://localhost:5000`.
